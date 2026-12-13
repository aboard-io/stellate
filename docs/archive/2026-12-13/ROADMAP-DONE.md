# STELLATE 88: the plan as it was worked (2026-12-07 to 2026-12-11)

The roadmap as it grew, kept whole: every request in Paul's words, every decision, and what was made, when and how.
What is still to do is in docs/ROADMAP.md, sorted; the section numbers below are the ones the code and the other docs
cite. Read this for why a thing is as it is; read ROADMAP.md for what comes next.


Paul's list of 2026-12-07, made into an order of work. One step at a time, each finished, checked and pushed before the
next; small steps before large ones. Nothing is live, so any step may break songs, presets, file formats or APIs: a
breaking change is noted in the spec and the demo songs are regenerated, nothing more.

Each step says what done looks like. Steps marked **(Paul)** need a decision or an action only Paul can take (an account,
a certificate, a public name); the work around them goes ahead.

**Order (Paul, 2026-12-07):** 7, then 6, then 14; then the rest in the order written (5, 8, 11, 12, 13); then Last.
**Focus (Paul, 2026-12-08):** "Just work on the core product and the video product. Do anything that improves stability
of the chip and the system." So: the engine and the app (7, 6, 14, 5, 8, 11) and the VSE-88, with stability work first
wherever it turns up; 12 and 13 wait (no signing at all for now); LO-RES, accessibility and modern skins at the very
end.

**Order (Paul, 2026-12-09):** "Leave the alternate front ends alone and get everything else done." Parked: 8 (many
frontends, languages, right to left) and the very end's LO-RES, accessibility and modern skins. Everything else in
the order above, two or three tracks at once.

**Decided (Paul, 2026-12-08):** the ROM cards' CUBE patches keep the sound the long-frame fix gave them (commit
88211c4: a frame read past a shared mip level's samples before; the presets re-levelled, the goldens re-blessed). "Keep".

## 0. Land the work in flight

- Merge s88-mixdesk2 (the MXA-88 desk) and s88-sing2 (the singing) into stellate88; one full UI walk to regenerate the
  coverage files; push.
- Done: stellate88 holds every branch; the queue in the handoff memory is empty.

## 1. A playable artifact

- Publish `ui/` (the web build: the engine as WebAssembly, the samples, the demo songs) as a private claude.ai artifact.
- Done: Paul can open it and play, on desktop and phone. Republished at the end of each later step that changes the screen.

## 2. Small fixes (an hour or two each)

1. **Genre search filters.** COMPOSE's search shows only the genres that match (it highlights them today). Both views. *Made (52b70c9).*
2. **The splash's logotype colour-cycles.** The STELLATE 88 wordmark runs through the palette, as a 1988 title screen. *Made (c557c35).*
   Off under reduced motion.
3. **No SID.** Every mention of the SID (the C64's chip: the AND-ed waves' history, comments, the spec, the UI's words)
   becomes the **STELLATE 84**, the fictional machine before this one. The waves keep their sound; the story is ours.
   The C64 plugin (EmuVST: src/Machine.cpp, chips.c, reSID) is untouched here; step 6 moves it out.

Done (2026-12-07): the search filters (name, place, family or mode; N OF M); the logotype cycles (and glints); the
SID is the STELLATE 84 everywhere but Paul's own quotes (presets S84 DRUMS, S84 KICK ..., category S84; the sound the same,
the goldens unchanged). HUBBARD LEAD keeps its name for now: a real composer's, Paul's call.

## 2b. What a 1988 studio would ask for (Paul, 2026-12-07)

From an imagined session with a head engineer: the box has to fit a real studio. In this order, smallest first:

1. **An 8-BIT converter.** `machine.dac` gains a third setting beside PERIOD (the ISD-88's 16-bit converter) and
   CLEAN (bypassed: a hi-fi card): **8-BIT**, the ISD-86's (the MULTI86 before it: 8 bits at 32 kHz, its own
   ladder, hold and filter), the 1986 sampler sound. And the converter chosen **per track** as well as for the song,
   so a vocal sound can be CLEAN while the drums stay PERIOD or 8-BIT.
   *Done (2026-12-07): 8-BIT, and `track.dac` per track (SONG by default); spec 20.*
2. **Separate outputs**: the plugin already has them (Main and Track 1..8, stereo, off until the host enables them).
   Left: each bus named for its track, the standalone app's outputs to the audio device's channels, and a test that
   each track's output carries that track and nothing else.
   *Done (2026-12-07): the standalone app opens 18 channels (the mix, then each track); the test in s88mix. The
   bus names stay Track 1..8 (JUCE can't rename a bus); spec 7, Separate outputs.*
3. **Host sync and MIDI timing**: the plugin already follows the host's tempo and position (loops and jumps) and
   places each MIDI event at its sample (JUCE gives both). Left: proving it. A test that a MIDI note lands on its
   sample at every block size, and that the sequencer stays on the host's grid over ten minutes with tempo changes.
   *Done (2026-12-07): `s88sync`: every block size from 1 to 4096 puts a note on the same sample (the reported
   latency after it); ten minutes, ten tempos, 23 loops, uneven blocks: every quarter within a sample; spec 7.*
4. **Alternate tunings**: a tuning for the song (and a track's own): Scala files (.scl and .kbm) imported, built-in
   tunings (just intonation, Pythagorean, meantone, 19 and 24 equal, maqam Rast and Bayati, gamelan slendro and
   pelog), and MTS-ESP so the DAW's tuning reaches it (its client library's licence checked against GPLv3).
   Everything that thinks in notes learns it: the voices, the chord track, the HARMONIZER and RESONATOR, the keys on
   screen.
   *Mostly done (2026-12-07): the song's and a track's tuning, the ten built-ins, Scala .scl and .kbm import, the
   voices, the chord track, the HARMONIZER, RESONATOR and RING MOD, and MTS-ESP (the DAW's tuning, and MTS SysEx);
   spec 40; and the keys on screen show it. Done.*
5. **Deep instruments: cube cards and multi-samples.** The engine already plays them (key zones, velocity layers, round robin, the sustain
   pedal), and the library has 78 zoned instruments, but they are shallow: one velocity layer each, 3 to 6 zones,
   about a second a zone (GRAND PIANO: 5 zones, 5 s in all). So:
   - **ROM cards of wave cubes** (Paul: cubes, not multi-sample cards). A card holds instruments as cubes, analysed
     from real recordings: X the register (low to high), Y the velocity (soft to hard), Z time (the attack's spectrum
     through the decay's), each frame one cycle. The machine already has all of it (TABLE operators read cubes
     trilinearly; KEY, VELOCITY and the MOD ENV route to TABLE X, Y and Z); a card is the cubes and the presets that
     wire them. Tiny (a 8x4x8 cube of 256-point frames is 128 KB), so a card holds many:
     - **PIANO**: grand, upright, electric (tine and reed), CP-70, harpsichord, clavinet.
     - **WINDS** (Paul): tenor, alto and baritone sax, flute, clarinet, oboe. A held note, so Z is not time but
       BREATH (soft and dark to the growl and the edge), on the mod wheel or aftertouch; the attack layer is the
       tongue and the breath before it.
     - **BRASS** (Paul): trombone, trumpet, French horn, tuba, a section. Z is BREATH (mellow to brassy), which brass
       is mostly made of; the attack is the lip's blat; trombone's slide is the operator's glide.
     - **GUITARS** (Paul): nylon, steel, clean electric, muted, overdriven; a bass card beside it (finger, pick, slap,
       fretless). Plucked, so Z is time as the piano's; the attack layer is the pick or the finger, and a fret
       noise on a slide.
     - **STRINGS** and **VOICES**: violin, cello, a section, pizzicato; choir vowels (beside the singer, not instead).
   - **An attack layer, as 1987's LA synthesis did**: one cycle can't hold a hammer or a pick, nor a piano's stretched
     partials and its strings' beating. So each cube instrument has a short sampled attack (about 50 ms a register
     and velocity) on a SAMPLE operator under the cube, and its preset detunes a pair of cube voices for the beating.
     The result is a 1988 piano, not a concert grand; the true multi-sample stays possible through import.
   - **Frames longer than 256 points for cards** (1024 or 2048): a low piano note's partials go far above what 256
     points can hold.
   - Sources: free recordings (Salamander Grand Piano, VCSL, FluidR3), their licences checked against GPLv3 and
     credited in ui/CREDITS.txt; the analysis (tools/make_cube.py) in the repo.
   - **Velocity layers in the library** where the sources have them (VCSL records dynamics; FluidR3 has splits).
   - **Bring your own**: import an SFZ, a SoundFont (tools/sf2.py already reads them) or a folder of WAVs named by
     note, mapped to zones and layers automatically, within the EXPANDED card's memory.
   *Started (2026-12-07): the engine reads 1024-point frames (cards' sets worked out when played, not in the ROM
   tally), tools/make_cube.py, and the PIANO card (seven cubes from FluidR3, an attack layer, seven presets); spec
   41, test s88cards. GUITARS too, and the GRAND CUBE from VCSL's Kawai at four recorded dynamics. WINDS, BRASS,
   STRINGS and VOICES too (18 held cubes, Z as BREATH on the mod wheel; the ROM file is now 17 MB). CUBE GRAND's
   attack is the Kawai's own strikes (GRAND STRIKE, four velocity layers), and KAWAI GRAND, the first velocity-layered
   instrument, rides the PIANO card (a card's samples are outside the ROM, which is full). FluidR3 has no recorded
   layers (its velocity zones are one sample through a filter), and VCSL's are pianos and percussion only. Bring
   your own: a folder of WAVs named by note, an SFZ or a SoundFont dropped on the machine becomes a zoned, layered
   instrument (spec 42). Left: real dynamics for the other cubes and more layered instruments (more recordings: VCSL's
   percussion, skipped for now). IMPORT takes instruments too.*
- Done: each with its tests, the spec updated, pushed.

## 4. A faster build and test system

Measured 2026-12-07: a merge's check took 12 to 14 minutes. The native build of an engine change is 2.5 to 4.5 min, ctest
6.5 min (four programs, s88tune, s88test, s88dests, s88playback, take about 3 min each), the UI 1.5 min (QUICK).

- **Tiers**: `check quick` (what the change touches: the targeted check made today, kept in tools/), `check full` (before a
  release: every test, fuzzing, long walks on a new seed). No nightly runs (Paul: a pre-release thing).
- **Split the four slow programs** into their parts, so ctest runs them across cores; and find why each is slow (most
  render minutes of audio to check a value a second would show).
- **ccache** for the native build, and the wasm build's own incremental objects (done: 37 s to 10 s).
- Done: a typical merge checks in under 4 minutes; `check full` exists and has run once, before the first proper release.
- **Made (2026-12-07)**: `zsh tools/check.sh quick|full` (full runs the fuzzers and the long walks). s88test's scenes, s88dests (8 parts) and s88tune (its
  sections, section 2 in 6 parts) run as separate ctest entries: s88test 217 s to 26 s, s88dests 290 s to 45 s, s88tune
  310 s to 50 s, ctest as a whole 6.5 min to under 3 on 20 cores; a test-only change checks in 5.2 min (build 1 min,
  ctest 2.9, UI 1.4). ccache is installed (Paul, 2026-12-07) and the plugins' link-time
  optimisation is a switch (S88_LTO, on for releases, off in the working build): a clean native build 77 s to 26 s, an
  engine change 2.5 to 4.5 min to 2 s (the time was LTO's link, about 50 s a plugin, which ccache cannot keep). *Made (2026-12-10)*: the last two split the same way. s88playback had
  grown to 313 s (its perform sweep renders every demo song's tracks; the singers on CUBE and the new songs made it
  slower): `rest`, then the sweep in 16 parts by song and track, 31 s; each track on a fresh machine, as its own part
  found it measuring what the track before had left playing (BOSSA's bass, silent in its first bar, was measured as
  playing). s88arrange 47 s to 13 s: `rest`, and following the chords in 8 parts by song.
  Then the next four the same way (2026-12-10, Paul: "Go"): s88budget 85 s (every demo song played through) to 25 s,
  s88golden 48 s to 10 s (by a hash of each name, so each part still finds a golden gone), s88sound 39 s and s88mix 38 s
  to about 15 s. No test now runs past 40 s, but the whole of ctest stays at 100 s on this Mac: its 134 tests are 1,670
  s of work over 18 jobs, so the cores are the limit. Faster now means less work.
  Less work, begun (Paul: "Skip audio"): `Engine::notesOnly`, for tests that read only the notes: the sequencer runs and
  every note is triggered and logged, no voice is rendered and nothing mixed. s88arrange plays its note checks under it,
  47 s to 5 s whole (its split taken back out), and checks that 8 bars of four demo songs (singers, a 303 line, the band,
  layers) trigger the same notes at the same places either way. s88budget's pool cannot use it: a voice ends when its
  envelope does, so the pool needs the voices rendered.

## 5. Dead code and legacy thinking

Breaking changes allowed, so:

- Song formats: one version, no migrations for formats no file of ours uses (v1 tables as OSC waves, the held-LFO trick,
  Song3's paths, JOURNEY's leftovers). The demo songs and presets are regenerated in the one format.
- Code no path reaches (the walks' coverage and a compiler's unused warnings say which); the spec's sections that
  describe removed things become a line of history.
- Names that tell the story of how it was built rather than what it is.
- Done: a list of what went, the line count before and after, every test green.
- **Made (2026-12-08):** what went: version 1 songs (the engine's migratePatchV1, migrateSong's v1 block, migrateEcho,
  the version argument and its branches in opFrom and patchFromJson, MODE_LEGATO; the screen's migrateOp, migratePatch,
  V1_ECHO_DIVS); the held-LFO migration in both (no preset, kit or song had the form); the version 2 projection for an
  older engine (M.engineV3, songForEngine's, the store's; every engine reads version 3, and the tests' backend now says
  so); about 55 screen members nothing read (the JS wavetable reader, old name lists, drawing helpers, aliases) and the
  engine's isPackFx; the spec's v1 notes and 31.6 now a line of history. Lines: engine 31220 to 31126, screen JS 18298
  to 18167. Songs regenerate byte for byte; goldens unchanged; every test green (but the LO-RES touch routes, at the
  very end). Left: the version 2 to 3 migration stays (the demo songs are written as version 2 and moved by the engine,
  tools/make_songs.js; the Stellate composer reads version 2: S.toV2).
- **Made (2026-12-09):** the presets' and songs' 3,052 numeric mod destinations are names (found on the way, below);
  the names that told how it was built: the engine's "legacy" destinations are the voice's own (`code`, `moveByCode`,
  `codeLane`, `F_CODE`, `destOfNumber`; model.js `M.DEST_OF_NUMBER`) and the rest "general", not "new"; s88v3 is
  s88arrange and s88round3 s88playback. The screen's machinery for pages not yet converted to commands went (LEGACY was
  empty: K.legacyPage, K.legacy, K.legacyLint and the walk's report). Goldens bit for bit, every test green. Kept: the
  version 2 migration (above); the cast's `legacy` stand-ins in ui/cast.json, which the band fixtures use (they run
  the composer without the model's SING_DEFAULTS).

## 6. Code quality

- **JS: TypeScript's checker, strict, without a build step**: `// @ts-check` and JSDoc types file by file, `tsc --noEmit
  --strict` in the check. The kernel (ops, schema, doc), the commands and the model first.
- **C++**: -Wall -Wextra -Wshadow -Werror for the engine, clang-tidy's bugprone and performance checks, the sanitizers in
  the full (pre-release) check.
- **The command graph**: every command declares its arguments as a schema (today gen() draws them and run() trusts them),
  its needs as data (today a function), and its effects; the graph (tests/ui/commands.dot) is drawn from the
  declarations, not only from the walk. The same declarations drive the help (step 11), the accessible frontend (step 9)
  and the tutorial's checks.
- Done: strict on the kernel and commands; the engine builds with no warnings; the command schema in place.
- Progress (2026-12-08): the engine and the VSE-88 build with no warnings; `tools/check.sh full` builds them again with
  -Werror (S88_WERROR, in build-werror) and runs fuzz_vse with the other fuzzers. TypeScript's checker (7.0.2, a dev
  dependency: `npm install`, then `npm run typecheck`; both checks run it) is strict on the song kernel (ops, names,
  fold, store, edits, schema) and the command registry; the shapes in ui/types/*.d.ts.
  The command schema (2026-12-08): every one of the 592 commands declares its arguments (`args: { t: 'int', k: 'int?' }`;
  a value command's value is its value's), first written from what a full UI run and every gen and key gave them
  (`ARG_LOG=file node tests/ui/run.js` logs it again); C.exec says on the console, and the tests fail, when a command is
  given what it does not declare; the lint wants a declaration; a test holds every gen and key to it.
  clang-tidy (2026-12-08): bugprone and performance on the engine and the VSE-88, every finding an error, in
  `tools/check.sh full` (build-tidy); `.clang-tidy` says which checks are left out and why (thousands of findings on
  DSP's deliberate int and float arithmetic, none a bug when looked at). Fixed: a copy moved, a string by reference,
  two reserves, single-character appends, an assignment taken out of an if. No sound changed.
  The pages (2026-12-08): the whole screen (ui/*.js, ui/os/**, model.js among them) under the checker without strict
  (tsconfig.ui.json: names that exist, properties a module has, calls that fit), held by tools/tsc_ui.mjs to a baseline
  of what it found when it began (109, each looked at: the checker reading a JS array or a fallback object too
  narrowly); a new finding fails `npm run typecheck` and both checks. It found two duplicated keys (a LO-RES route,
  PERFORM's SMOOTHING gen), harmless, taken out.
  The model (2026-12-09): ui/model.js in the strict check, its baseline entries gone; its shapes in ui/types/model.d.ts
  (S88Model: every table and helper, and the patch, operator, LFO, route, destination, insert, mangle, sample, chord and
  start-up log shapes), so its own callbacks are typed from them. Left out of the page check, which without strict null
  checks reads two of its narrowings wrongly. Found, none audible: TREMOLO's SYNC list read M.RATE_SYNC_NAMES, which
  never existed (the literal after it was always used); the demo song's v: 2 was always overwritten by v: 4; the chord
  suggestions passed a genre suggest() never read. The page check was red when this began (new files): the worker
  scripts (compute.js, worklet.js) left out like sw.js, the cube's and AUDIO's fields in the shapes, and a duplicated
  needs on audio.edit (the second, the one that always won, kept).
  Needs and effects as data (2026-12-09): a need is a condition named once (C.need(name, test, says): 'drum',
  'track.at', 'notes.sel', 'desk.group' ...; 25 of them, each in plain words); a command lists its needs in `requires:
  ['notes.sel', '!drum']` ('!' must not hold), and C.def makes its when from them (and from a when of its own after
  them, where part of it is not data). C.needsOf(id) says what a command needs in words, for the help, the graph and the
  accessible frontend. A command's effects: `writes: ['tracks.*.patterns', 'progs']`, the places in the song its ops may
  change; C.exec checks every op against them (C.writeErrors, on the console), the lint wants every need registered and
  every place one the song's schema has, and a test fails on an op outside them after both walks. Converted: 99
  commands' needs (the shared conditions found so far: the desk's groups and pads, the chords, the voice operator,
  the LFOs and routes, selections, a track's mode, room for a track or a pattern, undo and redo), and 39 commands'
  writes (the desk, the chords, the selection's edits, a section's removal). Left as functions, 274: a test used by one
  command alone (naming it would add a name and nothing else), one that reads the value it is given (a choice from a
  list, C.readsValue), one that asks the page's own state (a selection on the audio page, a picker's list), or one that
  tries the edit to see if it does anything (moveSub). Next: name the next shared ones as they are found, writes for the
  commands that return ops, and the graph (tests/ui/commands.dot) drawn with them.
  The bridge, the budget, MEMORY and the worklet (2026-12-09): ui/bridge.js, ui/os/hires/budget.js and
  ui/os/hires/pages/v-memory.js in the strict check; the engine's half of S88 in ui/types/bridge.d.ts (merged into S88Model:
  the calls, the status, the budget and cpu answers, the takes, the files). ui/worklet.js strict in its own scope
  (tsconfig.worklet.json, no DOM; the scope and the emscripten module declared in ui/types/worklet.d.ts, as TypeScript
  ships none), and tests/wasm.test.mjs now runs the file itself in a made-up worklet scope (with the page's clock and
  without: ready, the library, a second of the demo, the cpu call's own timing, an unknown call answered). Found: the
  bridge's old track and scene editors (addTrack, removeTrack, duplicateTrack, moveTrack, captureScene, bake) were
  called by nothing but tests/bridge.test.mjs (os/doc/edits.js does them, undoable), and on a version 4 song
  bake(replace) threw (it read track.mangles and pattern.lane) and captureScene made a scene without an id: gone (Paul,
  2026-12-09), with their part of the bridge test; tests/ui/kernel.js now holds what it checked of the kernel's edits
  (a duplicate plays where its original does, the scenes follow a move and a removal). The engine's bake command
  stays (render's notes under the old name). M.select was defined twice: once now.
  A file the page loads as 'name.js?N' (worklet.js?5) must change its tag when it changes: tools/cache-tags.json keeps
  each tag and the file's hash at it, tools/cache_tags.mjs fails when the file changed and the tag did not (in npm run
  typecheck and check.sh; --write after a bump).
  *Made (2026-12-09, Paul: "If something isn't strictly type safe then true it up"): the whole screen but LO-RES in the
  strict check, 90 files, none `any` at the module level: each global (S88, S88App, S88V, S88K, S88G, S88D, S88L,
  S88State with UiState, S88Transport, the band composer, the hosts' S88Web and JUCE) has its interface in ui/types and
  the code building it is checked against it; no @ts-ignore anywhere. The checker found real bugs: the sidebar's
  mangle badge read track.mangles (gone since schema 2) and never showed; a failed library or tables load was
  swallowed (web-backend.js parsed an answer already parsed); SOUND's tuning pick drew a long name as "undefined"; a
  missing pattern index made NaN (C.ctx). tools/tsc_ui.mjs and check.sh no longer pass when the checker is missing (a
  worktree without node_modules ran nothing and said "no new type errors"). LO-RES keeps the loose check and its
  baseline (169 findings) until it is taken up again.
  Left: the `any`s that are honest (the engine's JSON answers, a drag's scratch values, a few kernel.d.ts fields the
  schema fills that could be required: Song's progs, fx, tables, mix; Morph.from as a point).*

## 7. The engine, reviewed: the chip, the sound and the mix

A critical review first (docs/ENGINE-REVIEW.md), then the changes it argues for, one at a time with its golden renders.
Things already known to look at:

- **The ISD-88's voice architecture**: nine operator kinds behind one switch; a voice's cost model; the 8 voices x 4
  operators shape; mangles as a separate layer type; where SIMD is and isn't used.
- **The DSP-88**: three send slots in a chain with feeds, the pack's 14 programs, sends-as-inserts hosting; the reverbs'
  energy measured offline and hard-coded.
- **The MXA-88**: the desk was merged today next to the effects pack; the key bus is now one buffer for two features.
- **SMART MIX**: a hand-written model of the whole engine's loudness, refitted after every change (today's refit found a
  constant run off to -39.5 dB; after the singing merge the masters fell from 98.9% to 95.7% within 2 LU, the new
  singer's EFFORT and tract not in the model). It began by rendering and measuring; Paul: measure the engine again if
  that is now faster than the model (it works well as it is, so this is measured first, decided on the numbers).
- **The singer's tuning** (Paul: "tuning synthesized voices is hard"): research before changing. How real singers'
  pitch behaves (the scoop into a note, overshoot and settling, vibrato's rate and depth and its delayed onset,
  jitter, drift on held notes, a choir's spread), how formants and a fundamental interact (a bright vowel or a filter
  can make the ear, and our tracker, hear the wrong harmonic), and what the published singing synthesizers do. Then
  test against listening, not only the tracker: the merge on 2026-12-07 found the tracker reading CHOIR 1 a fourth
  flat once its filter moved.
- Done: the review written, its changes landed, goldens updated with each change explained.
- **Made (2026-12-08):** the review (docs/ENGINE-REVIEW.md, ten changes ranked). Change 2 started: SMART MIX measures
  each pitched sound's notes (src/stellate88/SmartMeter.h; spec 17.5), and the factory trims are no longer applied with
  the meter on. A new test applies SMART MIX's ops and renders: 50 of 61 demo tracks land within 1.5 LU. RIVER's first
  call takes 0.9 s, and later calls 28 ms. Drums measured too (a pad's first 250 ms). Still to do: inserts' gains (a
  part's measure disagreed with the song's for an auto WAH, spec 17.5: find why first), the reverbs' energy; the fitted
  tables retired; then changes 1 and 4 to 10. Change 3 made (2026-12-08): src/stellate88/MixConst.h (the return's 1.4, the
  master's 1.3, the echoes' feedback scales) and Mix.h's ROLE_TARGET_DB, used by the engine, SMART MIX, the
  calibration tool, the leveller and the test; OP_COST's two copies (C++, ui/model.js) held equal by s88budgettest.
  Goldens bit for bit. The meter's own cost noted for change 7: a fresh engine per note adds ~80 MB to the peak.
  Change 4 made (2026-12-08): the operator's waveform code once, `opWave` (src/stellate88/VoiceDsp.h), called by
  the reference and the lanes; the lanes keep only their looping-SAMPLE read. SIMD against reference and the goldens
  bit for bit. Change 7 in part: StripEq's still bands worked out once a block; memory measured by owner.
  Inserts (Paul chose the excerpt, 2026-12-08): the song as SMART MIX leaves its inserts is played from its start for
  20 s, and each track with an insert measured against the model over the same 20 s (spec 17.5). 51 of 61 within 1.5
  LU, the worst 3.4; RIVER's first call 1.3 s native. **SMART MIX is done** (2026-12-08); its leftovers are at the
  very end of this roadmap.
- **The native-against-wasm gap's cause, found (2026-12-08; ENGINE-REVIEW 7, change 9):** macOS's libm and
  emscripten's musl differ in the last bit of every transcendental function (one SINE operator shows it). The fix,
  waiting on Paul: one vendored maths library (musl's, MIT) in both builds and contraction off. That makes them
  bit for bit, and every golden moves once.
  *Made (2026-12-08, Paul: "Use the library"): musl's maths in both builds, contraction off; every demo song bit for
  bit in the plugin and the browser, and the test demands it. Goldens moved once (ENGINE-REVIEW change 10).*
- *Made (2026-12-09, Paul: "Make it honest"; bf48f47, spec 22.10): the slot model (ENGINE-REVIEW change 10). A voice
  pays for its filter, drive and DAC grit, DRUM costs 6, RIVER needs the EXPANDED card, and MEMORY's CPU and SYSTEM
  views read the engine's own timing (spec 22.9). Left of 7: the cheap savings (change 7, in part).*
- **SIMD across unison for MONO and LEGATO tracks** (ENGINE-REVIEW change 10's second half): Paul, 2026-12-09, "Simd is
  fine". Measured first; the goldens re-blessed once if it moves them. Next after SMART MIX the old way.
  *Measured (2026-12-09, build/s88voicebench, native, a song with one track playing, sends' returns at 0): the machine
  idle 296 ns a sample; one MONO SUPERSAW note at unison 1, 332; at unison 8 on its three oscillators, 390; a POLY
  four-note chord, 413. The unison copies of the heaviest sound cost about 58 ns of 390: SIMD across them would save at
  most about 40 (10%), and the demo songs' MONO and LEGATO tracks use 2 copies on one oscillator (a few ns). Not built:
  not worth a re-blessing of every unison golden. What the idle machine spends instead: about half on the three send
  slots processing silence (the HALL, the PING-PONG's echo, the ENSEMBLE), about 18% on the ENSEMBLE's four double
  sin/cos a sample (Fx.cpp:152). A slot that sleeps on silence (bit-exact only if its LFOs keep their phase and its
  lines are exactly zero) and the ENSEMBLE's LFO as a rotation (not bit-exact: its goldens move) are the cheaper wins,
  for change 7.*
  *Made (2026-12-10), both. **A send slot sleeps on silence** (Fx.cpp FxSlotProc::process): its input and its output
  under -140 dBFS for half a second, it is cleared and does no work until its input comes back. Not bit-exact (a
  hall's tail would take 20 s or more to reach zero; it is cut at -140, under a 24-bit converter's floor); woken, its
  oscillators start where a reset puts them. **The rev C ENSEMBLE's two oscillators turn as rotations**, their sin and
  cos taken once a block. The machine idle (INIT, nothing playing): 256 ns a sample to 96; a rev C song silent, 227 to
  92 (the rotation alone 227 to 192). s88fxpack: every one of the 19 send programs asleep after 40 s of silence, the
  same as awake to -120 dB until it slept, the next burst as loud within 1.5 dB. Five demo songs' goldens moved
  (re-blessed: the rotation's rounding, and tails under -140 dB), no preset's.*
- *Review change 7 is done (ENGINE-REVIEW 2.2): the inserts' CHOPPER ring (2026-12-08) and the pack's programs
  (2026-12-09) made when a song first asks for them; a prepared engine at 48 kHz 52 MB to 24.3 MB. The send slots' 5 MB
  left on purpose. Made 2026-12-10 (Paul: "Engine review"): the tools' loudness streamed (ENGINE-REVIEW 4.5):
  `s88level songs` 2.04 GB at its peak to 322 MB, byte for byte.*
- *Made (2026-12-10, Paul: "Then do the cpu stuff"), bit for bit: the demo songs profiled (build/s88voicebench, then
  `sample`). The voices are most of every song; past them, the doomed effects spent their time in the maths library:
  their ring read took `fmod` of a place nearly always inside the ring (fmod gives such a place back exactly: now
  skipped there), and MAIL ECHO worked out each repeat's darkening (an `exp` and a `pow`) every sample (now when its
  generations shuffle). CHANNEL 88 1,245 to 1,164 ns a sample, KARAOKE AT THE MALL 855 to 763; goldens unchanged.
  Then, not bit-exact (Paul: "Yes do it"): the COMPRESSOR insert's detector one logarithm (of the peak squared times
  the mean square) where it was two, and its gain a power of two where it was `pow(10, dB/20)`. The songs with one 3 to
  6% faster (RIVER 1,300 to 1,254 ns a sample); their renders differ by 89 to 95 dB under the music, the level by
  0.0000 dB. The four songs' goldens re-blessed (ACID HOUSE, CHANT + BEAT, FIFTY HERTZ, RIVER), no preset's.*
- *Made (2026-12-10, Paul: "review the chips code for math we could do to make things better"): ENGINE-REVIEW
  section 10, on an x86-64 Linux machine, the first run of the suite off the Mac (113 of 118, then 118 of 118).
  **Stability, found on the way:** a block's events at one position were sorted with no order among themselves, and
  the C++ library chose it: under Linux's library a bar's first hits reached the voice card in another order once
  more than 16 fell in a block, and five demo songs rendered apart from the browser's from the first note. Ties now
  sort by the order taken. Every golden blessed on the Mac reproduces on Linux bit for bit, none re-blessed, and
  native x86-64 matches the wasm on all fifteen songs: the goldens are one set, not one a platform. Three tests ran
  whole blocks off the end of their buffers (macOS let it pass, glibc aborted): fixed. The engine, the VSE-88 and
  their tests build without JUCE (`-DS88_PLUGINS=OFF`) and with `S88_WERROR` on clang 18. The glottis tables and a
  table made from a recording took their sines from the platform's C library: now the machine's own. **The maths, bit
  for bit:** the inserts' ring read (Ring.h: one reader for the three copies) worked out its place twice a stereo
  read and wrapped with a 64-bit division: CHANNEL 88 1,706 to 1,521 ns a sample, KARAOKE AT THE MALL 953 to 860.
  Rev B ENSEMBLE's pan gains once a block (six trig calls a sample), PHASER's all-pass coefficients once for its
  stages, the glottis FFT's turns once a stage. **x86-64 only:** the four-voice lanes' `floor` was four calls into
  the C library a vector; built for SSE4.1 (`S88_SSE41`, on by default: Paul to say if a 2008 Intel, 2011 AMD floor
  is wrong) TRANCE GATE 1,109 to 815 ns a sample, RIVER 1,054 to 974, to the same bit. **Not made:** six
  golden-moving candidates (the effects' per-sample sines as rotations, `pow(2, x)` as `exp2`, and so on) were
  timed and are each under 2% of a song that has the effect on: advice, none (ENGINE-REVIEW 10.6). The wasm in this
  commit was built here with Emscripten 7.0.4 and renders bit for bit with the native engine.*
- *Review change 2 ("measure instead of fit") is superseded: Paul, 2026-12-09, "SMART MIX, the old way, smarter",
  and 2026-12-10: "Smart mix is not supposed to use audio. It's supposed to calculate based on note ranges otherwise
  it gets into a combinatorial disaster." SMART MIX is the model: notes, ranges and the factory sounds' known levels
  A spectrum measured from a rendered note was added and reverted the same day (3e3c30b). Then SMART MIX rebuilt on
  the notes and the roles alone (Paul: "Yes"; spec 17): the meter, the model of each sound, the fitted tables and the
  calibration tool are gone.*

## 8. Many frontends on one engine; languages; right to left (parked, Paul 2026-12-09)

- **Layers**: the engine (C++); the song and its commands (ui/os/doc, the kernel, the command registry: no drawing);
  surfaces that draw and take input. Today the commands and the HI-RES views share files (v-*.js define both).
- **Surfaces**: HI-RES (the canvas desktop), LO-RES (the phone), an old-school desktop, the accessible one (step 9), audio
  only, and whatever comes next; each a folder that only reads the model and runs commands.
- **Internationalisation: Mozilla's Fluent** (Project Fluent, fluent.js): every string the user sees in .ftl files by
  locale, plurals and genders in the language's own grammar, English the first; the copy lint (tools/check_copy.js)
  reads the .ftl.
- **Right to left**: the kit (K) lays out in logical edges (start and end, not left and right) and a mirrored surface
  falls out; text runs through the browser's bidi; the piano roll and the timeline keep time running left to right (as
  scores do in RTL languages) by choice, written down.
- Done: commands out of the view files; one string table in Fluent; an RTL pseudo-locale that mirrors the screen, walked
  by the tests.
- *Progress (2026-12-09; Paul: "a mobile app in Swift using native widgets should be able to use the same interfaces as
  the accessible version for the blind or the web wasm retro version"): spec 48. The core runs alone (no toolkit, no
  canvas, no DOM: tests/core.test.mjs, in both checks); the host interface (`S88Host`: say, confirm, prompt, the clock)
  in place of the kit in every command; `C.describe`/`C.act`, a control as data for any surface; the video chip behind
  `S88Vse` (spec 43.17). Every page's logic and commands moved into the core (626 of 676 commands; the 50 left are LO-RES's own, the `go.<page>` list, the browser's file dialogs, a few views' scrolls and gestures, and five that read the palette: spec 48). `ui/os` laid out as twelve packages with a manifest, READMEs and a boundary check (spec 48, ui/os/README.md). Next: LO-RES's 54 copied choices into their commands, the palette into the core, the
  file pickers into the host, then each page's layout as data.*

## 11. Help and a tutorial, as an old manual

- **Help**: a manual in the old style (chapters, a page per page of the machine, the commands' own words from step 6),
  reachable from any control (its tooltip's "more"). It explains **every icon and every area** of the app in simple,
  plain language (Paul), with a picture of each.
- **Tutorial**: "your first song", three ways (an ACID HOUSE track, a ROCK song, a classical MINUET), each a sequence of
  steps that the command graph checks as you go (a step is done when its command ran), through the whole machine:
  patterns, notes, sounds, the mix, the arrangement, the export.
- Done: all three tutorials complete by the walk (a test runs each one).
- **Made (2026-12-09):** HELP (ui/os/app/help.js, ui/os/hires/pages/v-help.js; the words in ui/manual). Fifteen chapters,
  THE MACHINE and one a page, each its lead, what the page is for, its parts top to bottom with the controls that live
  in each (their icons, names and tooltips from the registry), and how-tos; THE ICONS, every icon and what it is a
  picture of (ui/manual/icons.json, written by tools/make_icons.mjs from each drawing's `is:`); TUTORIALS. The manual on
  the top bar (a new icon, mHELP: a spiral-bound manual) opens it at the page you are on; F1 or ? over any control
  opens it at that control, lit; BACK or ESC returns. Three tutorials (ACID HOUSE 18 steps, ROCK 19, MINUET 19), each
  step shown in the status bar's place and done when its command runs (C.watchers), SKIP and STOP. tests/ui/help.js:
  every one of the 600-odd commands is in exactly one chapter's area (a new command fails the test until the manual
  says where it is), the chapters' lengths and ASCII, every chapter drawn with the lints holding, F1 at PLAY, the icon
  glossary complete, and each tutorial played step by step to its end. The chapters' prose was drafted from the code
  and the spec and is Paul's to read; not yet: a picture of each page beside its chapter, LO-RES's HELP (parked).

## 12. Open source, and the new stellate.app (deferred, Paul 2026-12-09)

Paul: "Defer open source and plugins." Kept as written, after everything else that is not parked. Later the same day,
to the outward steps (the C64 plugin's own repository, tagged releases, the site): "Yes on 12". Approved for when 12's
turn comes; still deferred in the order.

- **Decided (Paul):** STELLATE 88 becomes a branch of the existing Stellate project on GitHub, and releases are tagged
  from now on (v0.x while it moves fast).
- The C64 plugin (EmuVST) moves to a repository of its own (its history kept); this one is STELLATE 88 alone.
- README, LICENSE (**GPLv3**, Paul: open and always will be. JUCE 8 and 9 are AGPLv3 or commercial, not GPLv3: GPLv3
  code may be combined with AGPLv3 code (section 13 of each), so our code stays GPLv3 and the plugins, as built with JUCE,
  carry AGPLv3's terms too; the web build and the engine use no JUCE and are GPLv3 alone. Checked again before release), CONTRIBUTING, a code of
  conduct, the docs folder reorganised (the spec of record, the manual, the architecture, the roadmap).
- The website: the web build is the site (it already runs in a browser), hosted on **Cloudflare** at stellate.app
  (Paul: eventually). Old work is not precious: the earlier versions (the C64 plugin, MULTI86, the old Stellate) are
  listed and downloadable from the About page.
- Done: a fresh clone builds and tests from the README alone.

## 13. A family of plugins, and a downloader (deferred, Paul 2026-12-09)

- Split by the machine's own parts: **STELLATE 88** (the whole groovebox), **ISD-88** (one synth voice: the operators,
  mangles, the library), **DSP-88** (the effects chain as an effect), **MXA-88** (the channel strip and SMART MIX on a
  track), **VOICE** (the singer: words to a sung part), the **SEQUENCER** (Paul: one track's sequencer, its patterns,
  subs and mangles, driving any instrument), perhaps a drum machine. One engine, built with what each needs.
- **Stellate Update** (Paul): a desktop app that looks at which plugins are installed (and which versions), and
  downloads and installs the ones asked for. **Unsigned for now (Paul, 2026-12-08: "Don't worry about a signed
  plugin")**: no certificates, no notarizing, no Trusted Signing until Paul asks again.
- **Platforms**: macOS and Windows first (VST3, AU on the Mac, the standalone app); Linux (VST3, the app as an
  AppImage or Flatpak, releases signed with GPG); iOS and Android as the LO-RES app.
- Done: the plugins build as separate targets from one source tree; the installer designed and built, unsigned.

## 14. Paul's list (2026-12-07), after everything above

New requests go here, at the end, in the order they came; the roadmap above comes first.

1. **Lane smoothing.** Every lane gets a way of moving between its steps and an INTENSITY slider, as Surge XT's step
   sequencer: STEP (a level per note: the default), GLIDE (slides to the next step; intensity: how much of the step
   the slide takes), CURVE (slow curves through the steps; intensity: straight to fully rounded), RISE (each step
   climbs to its level, then snaps; intensity: how deep it starts), FALL (each step hits its level and falls away, a
   pluck; intensity: how far). Worked out each block from the step's place in time (the engine's lanes now change only
   on the step).
   *Done (2026-12-08): `lane.shape` and `lane.intensity` in the song (none: STEP, as before); the engine sets a shaped
   lane each control block; NOTES' SHAPE menu, INTENSITY field and the curve drawn; spec "Lane shapes"; `s88laneshape`
   and the UI's "lane shapes" test. VELOCITY, mangle parameters and PAD MUTE stay a value per step.*
2. **The choir tuned.** A VOICE's COARSE (semitones) and FINE (cents), as the oscillators have.
   *Done (2026-12-08): `singCoarse`, `singFine` on the VOICE operator (their own keys: an OSC's fine left on an operator
   made a VOICE is not heard; old songs bit-exact); on the card, the expanded choir's head line and LO-RES's SINGER view;
   spec 21.7; `s88voicetypes` and the UI's "voice: COARSE and FINE" test.*
3. **More voice types**: CHILD, OLD MAN, OLD WOMAN, a giant (GALACTUS), and more: each its tract length, its pitch
   range, its breath, its vibrato and its wobble.
   *Done (2026-12-08): CHILD, OLD MAN, OLD WOMAN, GALACTUS, CHIPMUNK, DIVA, MONK, as data (`VOICE_TYPES`, Model.cpp):
   tract, range (a character sings a note outside it an octave in), breath, jitter, shimmer, vibrato depth and rate,
   wobble, gain; spec 21.7; `s88voicetypes`. No preset uses them yet.*
4. **The singer as a vocal tract**, in the spirit of Pink Trombone: the tract's cross-section drawn as it sings (the
   tongue, the lips, the nose open or shut), moving with the phonemes.
   *Done (2026-12-08): THE THROAT (spec 21.8) on the expanded VOICE (THROAT turns the third panel) and LO-RES's
   THROAT view. It is drawn from the area the engine sings (the status's `speechNow.area`, `Choir::areaOf`, bit-exact),
   so it moves whichever engine sings. Tested in s88voice and the UI's "voice: THE THROAT" test. It shows only:
   dragging the tongue, as Pink Trombone does, is not in.*
5. **The AUDIO track** (Paul, 2026-12-07: talked through before; decided). A new kind of track, beside POLY, MONO, ARP
   and DRUMS, playing recorded audio as clips on the song's timeline: vocals, loops, a take from the DAW.
   - **Stereo**: a clip is two channels, panned and mixed as one stereo track; it goes through the track's inserts,
     its sends and SMART MIX as any track does.
   - **Recording**: from the audio input (the standalone app, the plugin's side input, the web app's microphone),
     armed on the track, counted in, punched in and out on the song's grid; and import (WAV, AIFF, FLAC; resampled).
   - **Clips**: placed on the song's bars, trimmed, faded in and out, looped, moved; tempo-locked (a clip keeps its
     bars when the tempo changes: stretched) or free (it plays at its own speed).
   - **A destructive editor**, as the hard-disk recorders of the time were: select a region of the waveform, then
     cut, copy, paste, silence, reverse, normalise, fade, gain, and **apply an effect destructively**: any of the
     machine's effects (the inserts, the FX pack, SMART EQ) rendered into the audio, so it costs nothing to play
     back. Undo through the song's history.
   - **Memory**: the clips' bytes are `MK_AUDIO` in the tally (section 22): in RAM in period mode, on the disk with
     EXPANDED. The song file carries them (or points at them, for big ones).
   - Each surface: HI-RES's editor (the waveform, the selection, the tools), LO-RES's, the commands; tests (a clip
     plays sample-exact on the grid, a destructive effect renders as it sounds live, undo returns the bytes).
   - **Made (2026-12-08):** spec section 44. Track mode 4; takes (stereo 16-bit at 44.1 kHz) kept by id in the
     studio's media store (`src/stellate88/Audio.h/.cpp`); clips sample-exact at 44.1 kHz, tempo-locked by WSOLA (its
     pitch kept) or free; the recorder (count-in, punch in and out per sample; the standalone's input, the plugin's
     optional side input, the browser's microphone through the worklet); WAV and AIFF read by the engine, the rest by
     JUCE or the browser, resampled by a windowed sinc; the editor (every edit a new take, so UNDO is the song's), any
     insert or the EQ rendered in as it plays live (within -50 dB); `MK_AUDIO` (RAM, or the card's disk; what does not
     fit unloaded, silent); SMART MIX hears the clips (K-weighted, by octave band; within 0.01 dB of the playing track).
     The screens: HI-RES AUDIO (no tab: from SAMPLE, SOUND, ARRANGE), ARRANGE's clip rows, LO-RES AUDIO (CLIPS, EDIT,
     RECORD), the `audio.*` commands; song files carry their takes. Tests: `tests/s88audio.cpp`, `tests/ui/audio.js`.
     Not yet: STELLATE88_Native has no input (SDL's playback alone).
6. **The EXPANDED card, all of it.** EXPANDED (`song.machine.expanded`, section 22) is the machine's memory card: it
   doubles the pool of operator slots (256 to 512) and the RAM (2 to 8 MB), and adds a 40 MB disk, the hard-disk
   recorder. The pool and the RAM work today; the disk holds nothing yet. Left:
   - the disk filled: the AUDIO track's clips (item 5) and, there too, long user samples;
   - the screen: the card in its slot (on, off, what it holds), the memory pages showing ROM, RAM and DISK as they
     fill, and what a song with the card does on a machine without it (what doesn't fit, said plainly);
   - the ROM cards of 2b.5 (PIANO, WINDS, BRASS, GUITARS, STRINGS/VOICES) shown as cards in their slots too.
   - **Made (2026-12-08):** spec section 45. The disk holds the AUDIO takes and long user samples (`MK_LONG_SAMPLES`:
     past 8 s; with the card a sample may be 60 s, kept on the disk, `Studio::sampleRoom`; without, 12 s in RAM as
     before). `budget` gives the tally item by item, the ROM cards (bytes, sets, samples, whether the song plays from
     each), what is not loaded, and the period machine's view (what would not fit without the card, and why). HI-RES
     MEMORY (no tab: the top bar's gauge opens it): ROM, RAM and DISK by kind, the EXPANDED card's slot (a click puts
     it in or out), the six ROM cards' slots, what the song holds, WITHOUT THE CARD. LO-RES MEMORY under MORE. Tests:
     `s88budget`, `s88cards`, `tests/ui/memory.js`.
7. **Two new REMIX modes** (Paul, 2026-12-07), beside STUTTER, SHUFFLE and the rest on the master's REMIX button
   (section 12):
   - **CHOPPER**: chops the whole mix into pieces on the tempo's grid (its LENGTH: 1/32 to 1/4) and plays them back
     chopped: gaps, repeats, reversed pieces, pitched ones, the gate's rhythm changing every bar; its amount from a
     few cuts to a shredded mix. (The track insert of the same name chops one track; this chops everything at once,
     as a performance move.)
   - **SPLICER**: records the next measure as it plays, cuts it into slices at the tempo (eighths or sixteenths, on
     the beats and transients), then plays that measure back with the slices **rearranged**: a pattern chosen from a
     set (the classic break edits: swap the 2 and the 4, the kick pushed, the last beat repeated, half-reversed) or
     at random by its seed, so the bar keeps its groove but says something new. Held, it keeps splicing bar after
     bar; let go, the song plays on in time.
   - Both on the REMIX MODE parameter (automatable), in HI-RES and LO-RES, deterministic for a seed; tests that the
     slices land on the grid and the spliced bar holds the original bar's samples.
   *Made (2026-12-08): RM_CHOPPER and RM_SPLICER (Remix.cpp), REMIX MODE 0..15; `song.remix.amount` (CHOPPER) and
   `.edit` (SPLICER: RANDOM, SWAP 2+4, KICK PUSH, LAST BEAT, HALF REVERSE, ONE TWICE), `slice` for both; the pads,
   SLICE, EDIT and CHOP on PERFORM's panel and LO-RES's REMIX view; their icons; spec section 12 "CHOPPER and
   SPLICER"; `s88mix` and the UI's perform test. The pads had sent `length` as a number of bars, which the engine
   reads as an index: now by name.*
8. **MORPH as an envelope; a cube you can play by hand** (Paul, 2026-12-07: "It feels like MORPH should just be
   envelope. It's hard to get a good sustain out of the piano." Also: unclear what X does, and how to reach the
   wavetable with an envelope).
   - MORPH on a TABLE operator becomes an envelope on the position (attack, decay, sustain, release), drawn like the
     other envelopes, with a depth and an axis (X, Y or Z; a cube's TIME by default). It replaces the mod
     envelope's ENV → TABLE Z route in the card presets. The AUTOMORPH path (clicked frames, leg times) stays on the
     TABLE page as a second mode.
   - The operator shows X, Y and Z for a cube, each named for its axis (REGISTER, VELOCITY, TIME), with what drives
     it (KEY, VEL, the envelope) written beside it.
   - The card presets get a sustain: the level held at a set point, and the timbre held at a frame partway along
     TIME, not run out to the last frame.
   *Made (2026-12-08): `op.morph.mode` ENV or AUTO (missing is AUTO: old songs unchanged, no version change), with
   `env`, `depth` and `axis`; the engine's per-voice MORPH envelope (Synth.cpp); the TABLE card's TONE and MORPH
   faces, the axes named with their drivers, the envelope drawn in the card; LO-RES's MORPH ENVELOPE rows; the card
   presets on the MORPH envelope with a real sustain (17 presets changed); spec section 41 "MORPH as an envelope";
   `s88tablesmooth` and the UI test.*
9. **Resample into a cube** (Paul, 2026-12-07). Any sound on the machine becomes a cube you can play:
   - Hold a note on a track (any patch, mangled or not) and RESAMPLE TO CUBE renders it at eight pitches (X, the
     register) and four velocities (Y), and cuts each render into eight moments (Z, time), each frame one cycle read
     pitch-synchronously, as tools/make_cube.py does (in the engine, in C++, off the audio thread).
   - Also from the AUDIO track (14.5): a selected region becomes a cube, Z through it.
   - The cube lands in the EXPANDED card's memory with a preset that wires it (KEY, VEL, the envelope), and saves with
     the song.
   - **Made (2026-12-08):** spec section 46. RESAMPLE TO CUBE (SAMPLE beside RESAMPLE, TABLE, LO-RES's TAPE and
     TABLE) holds the track's sound at 8 keys (where the preset's KEY route puts each frame: 18 to 101) x 4 velocities
     in an engine of its own, a slice at a time in `idle()` (4 ms; 1 ms in the browser, where it runs between the
     worklet's blocks), each note read at make_cube.py's 8 moments, pitch-synchronously (`cubeFrame`, its pitch by an
     FFT autocorrelation). AUDIO's CUBE makes a take's selection one (X the note across, Y tilted softer, Z through
     it). The cube is media (`song.cubes`: `MK_CUBES`, 512 KB, on the card's disk when it is in), a table set the
     TABLE operators play by name, read-only on TABLE (its pictures from the engine), carried by the song file; its
     sound goes on a new track wired as CUBE GRAND is (KEY to X 29, VELOCITY to Y, the MORPH envelope through Z), one undo step.
     Tests: `s88audio` (Y brighter harder, Z darker later, the slices short), `tests/ui/cube.js`.
10. **The singer as a cube** (Paul, 2026-12-07). A sung tone under the singer's consonants. (The ROM's VOWEL CUBE,
    4x2x2, is synthesised and no preset wires it to the singer; the singer's own source is a one-dimensional table of
    glottal pulses. This is a recorded cube the singer drives.)
    - A VOICES cube for singing: X the register, Y the vowel (A, E, I, O, U), Z the effort (breathy to belted),
      analysed from free recordings of sung vowels (licences checked against GPLv3).
      *Candidates (2026-12-08, licences read on their pages; nothing downloaded; Paul picks):*
      1. *VocalSet v1.2 (Wilkins et al., Northwestern; zenodo.org/records/1442513): CC BY 4.0. 20 trained singers, all
         five vowels, scales, arpeggios and long tones; straight, breathy, belt, vibrato, fry. 8.1 GB (two zips),
         44.1 kHz WAV. The only free set with singers x vowels x range x effort: the first choice.*
      2. *EMVD v1.1 (Tailleur et al.; zenodo.org/records/17813678): CC BY 4.0. 27 singers holding a, i, u for 5 s,
         clear at three registers and distorted (growl, scream). 1.0 GB. Only three vowels: past belt, if wanted.*
      3. *PJS v1.1 (Koguchi, Takamichi): CC BY-SA 4.0 (one way into GPLv3). One singer, 100 labelled Japanese songs,
         0.26 GB, 48 kHz; vowels cut from it. Secondary.*
      *Rejected for NonCommercial or unclear terms: the Phonation Modes Dataset (CC BY-NC-SA, the best match
      otherwise), the Vocal Mode Classification set, the Choral Singing Dataset, Dagstuhl ChoirSet, CSD, OpenSinger,
      M4Singer, GTSinger, SVQTD, NUS-48E. Freesound has no suitable CC0 sung-vowel pack.*
    - The singer drives it: its vowel to Y (the VOWEL route it already has), its pitch to X, its dynamics to Z,
      with the consonants still the speech engine's.
    - *Made (2026-12-08): the CUBE engine and the SUNG VOWEL CUBE (spec section 47), from VocalSet (CC BY 4.0; 393 MB
      of its held vowels and scales fetched, analysed into 200 frames on the VOICES card, the recordings deleted).
      An engine of its own, chosen: no song changes. Heard by Paul (2026-12-09): "The cube voice is excellent".*
11. **MANGLE as a tab on each operator, not an operator** (Paul, 2026-12-07: "Make mangle a tab on the voice. Every
    voice can get its own mangles. No voice to the left.") Replaces section 30's MANGLE operator:
    - Each operator card (A to D) gets a MANGLE tab beside its sound settings, holding that operator's own chain (one
      or two mangles, as now). An operator with a chain plays the mangled notes as a layer; one without plays the
      track's notes. A can have one too: nothing depends on a neighbour, and no socket is spent on a MANGLE.
    - The FM rule stays: a mangled operator is lifted out of the algorithm and plays as a carrier, shown as now.
    - Songs and presets with a MANGLE operator load as its chain moved onto the operator to its left, and the socket
      OFF (a song version bump, with a test that the old songs play the same notes).
    - Not on a drum track, as now; LO-RES gets the tab too.
    *Made (2026-12-08): song version 4. `op.mangles` on any sounding operator (A included) makes it a layer, lifted out
    of the algorithm (`readLayers`, `M.opLayers`, `B.opLayers`; up to four layers a patch, `maxLayers`); an empty chain
    is none. The migration (Song3.cpp `migrateV4`, schema.js `{ to: 4 }`, `opChainsV4` in both; `M.patch` for a kept
    sound): a MANGLE operator's chain onto its left neighbour, the socket OFF; one that did nothing leaves nothing; only
    an empty MANGLE's lifted neighbour goes back into the algorithm (none of ours had one). `s88opmangle` plays its
    version 3 songs against their version 4 forms sample for sample; goldens unchanged; the four presets regenerate as
    exactly their migrations; the demo songs' fixtures differ only in `"v":4`. SOUND's cards get SOUND and MANGLE tabs
    (`op.tab`), LO-RES's OPERATOR view the same; MANGLE is no longer a kind in the pickers. Spec section 30 rewritten.*

## Last (Paul, 2026-12-07): the visual changes

Paul: "Do the visual changes for lores and accessibility and modern skins last." These come after everything above, section 14
included (their numbers kept, so references to them still hold). LO-RES, accessibility and modern skins have since moved
to the very end (Paul, 2026-12-08).

### 10. A visual pass: the effects and the numbers come alive

- Every effect gets a picture of what it does: a 3D spatializer for pan and width, the reverb drawn as its echoes
  fading, the echo's repeats, the chorus's wobble, the compressor's knee and the gain it takes, the gate opening.
- Numbers that are amounts become sliders or knobs; numbers that are choices become pictures.
- Paul (2026-12-07): playful, as Elektron does: each picture moves with the effect's intensity (VINYL's record
  spinning and wobbling with WARP, dustier with WEAR; TAPE's reels; DELAY's repeats bouncing away; REVERB's room
  growing; DRIVE clipping a wave; the CHOPPER's slices; the NOISE GATE opening and shutting).
- Done: each effect's panel has its doodle; a screenshot sheet of all of them.

### 10b. Icons, by hand

- **Study first** (docs/ICONS.md): Susan Kare's principles for small icons (her work is studied, never copied): the
  grid as the medium, one idea a picture, a silhouette that reads at a glance, everyday objects as metaphors, a
  family that looks made by one hand, clarity at 1x without anti-aliasing. Our 211 icons are measured against them.
- **An icon editor** (tools/iconedit/, a page that runs on the dev server): every icon at 12, 16 and 24 (and the big
  ones), a pixel grid to draw on in the palette, the icon shown at real size in context (a toolbar, a list) beside its
  neighbours, the lint's verdict live. An edit is saved as a hand-drawn override (tools/icons/hand/*.json) that wins
  over the drawn-in-code version, so the code stays the source for new icons and a person has the last word.
- **The app's own icons**: macOS (Icon Composer's layered icon for macOS 26, and an .icns for earlier), iOS (1024, with
  dark and tinted variants), the favicon set (an SVG, a 32 px ICO, the 180 px apple-touch icon, 192 and 512 for the web
  manifest), Android (an adaptive icon: foreground and background layers, and a monochrome layer for themed icons),
  Windows (a multi-size ICO, 16 to 256), Linux (hicolor PNGs and an SVG, a .desktop file). One master drawing, each
  exported by a script.
- Done: the study written; the editor in use; every icon passed by Paul's eye; the app icons in every format.

## After Last: plugins people make and share, as PNGs, in a sandbox (Paul, 2026-12-07)

A plugin travels as a picture, like a song (ui/os/core/png.js: its own chunk beside `stLa`), dropped or imported, shared
anywhere a picture goes. The rule: **a plugin is data or our own microcode, never arbitrary code** (no JS, no wasm
from outside).

- **Plugins as data first**: a plugin is a recipe of parts the engine already has (operators, tables, cards, mangles,
  DSP-88 programs, routings, a panel of knobs bound to them), checked against a schema and built from trusted parts.
  Nothing in it runs.
- **ISD-88 microcode, the user's own**: the machine's microcode (the spec already counts costs in it, section on
  `M.patchCost`) opened up as a small instruction set we define and interpret: an operator, a mangle or a DSP-88
  program written in it. Safe by construction:
  - no files, network, other songs or samples: it reads its inputs and writes its own few words of memory;
  - a fixed cycle budget per sample, counted when it loads (as a voice's cost is), refused over budget: it cannot hang
    the audio thread or drop out;
  - a verifier at load time: jumps in bounds, loops only with a fixed count, every register and table index in range;
  - the engine owns the output: DC removed, the level clamped, a limiter last, so no program can hurt ears or speakers.
  - Its own page in the 1988 manner: a listing, a step-through with the registers, the cost meter; the factory's own
    operators shown in it where they can be, as examples.
- **The file is hostile until checked**: size and decompression limits on the PNG and its chunk, every field bounded,
  text never put into the page as HTML; the PNG reader, the plugin loader, the verifier and the interpreter fuzzed in
  `check.sh full`.
- **Shown before it runs**: what it uses, its cost, its author; a content hash, so a shared plugin can be recognised
  and refused. (A signature says who made it, not that it is safe; the sandbox is the safety.)
- Done: a data plugin and a microcode plugin made, saved as PNGs, loaded on the web and in the plugin; a hostile set
  (over budget, out-of-range jumps and indexes, a decompression bomb, a deafening program) refused or tamed, as tests.

## After that: the VSE-88, a video chip, and karaoke (Paul, 2026-12-07)

The STELLATE 88's second chip: a four-channel video mixer played like the sound chip. One machine, two chips on one
bus (as 1988 machines were): it shares the song, the sequencer, the routing matrix, cards and the ROM, the microcode
and its sandbox, PNG sharing and the UI's pages and commands; it keeps its own thread, clock, budget and tests, so
audio never waits on a picture and the VST/AU can leave it out.

- **The chip (spec section, in the house manner)**: 320x200 at 30 fps (25 in Europe), 640x400 interlaced for titles;
  8-bit indexed channels, 256 colours each from 4,096, mixed in 15-bit RGB; 512 KB of video RAM (four channel frames,
  a title layer, the generators' tables); a frame budget in cycles a pixel with its own meter: over budget it drops
  the frame rate, not the frame.
- **The VID tab: four channels mixed like audio**: each channel a video voice: a source (a clip, a still, the camera,
  a generator), a treatment (brightness and chroma key with spill, posterise, mosaic, mirror, palette rotate),
  opacity with an ADSR on notes, position and zoom; a fader, a blend (add, multiply, screen, difference, key-over),
  mute and solo. The master: trails (its reverb), frame echo (its delay), strobe, scanlines (its tape). Transitions
  from a wipe ROM of 32 greyscale ramps.
- **Generators are its oscillators**: WORDS (the 3D lettering: the machine's font extruded, bevelled, chrome), plasma,
  tunnel, starfield, copper bars, the scope, a cube drawn in 3D, noise and bars. Factory microcode, the user's own
  later in the sandbox.
- **The VID bus**: a track sent to it gives the chip its notes, velocities, syllables and level (four followers, read
  once a frame, a frame late); every video parameter is a routing destination; video lanes in the sequencer cut, wipe
  and title on the beat.
- **Clips are samples**: imported at 320x200, quantised to a palette, run-length coded, stored on cards and counted
  against memory like samples; loop points and ping-pong (the stutter).
- **The library**: public-domain footage (archive.org, the Prelinger Archives and other collections marked public
  domain or CC0; each clip's licence checked against GPLv3 and listed in ui/CREDITS.txt), cut to short loops,
  downsampled to 320x200 and the palette, as a VIDEO card. Each download asked for first (name, source, size,
  licence).
- **Karaoke, the first job**: the syllable wipe timed by the words engine (a second palette a letter, the split moved
  on each syllable), two lines (the one sung, the next), the countdown dots in intros and breaks, the minus-one mix
  (the singer muted or a guide), pitch bars from the singer's notes, with the microphone and the tracker a live line
  and a score. Background generators driven by the drums and bass. "Render karaoke" exports a video (WebCodecs).
- **The demo song first, rewritten to show the whole machine** (Paul): RIVER today is eight tracks in D dorian and
  uses little of the system. The new RIVER tours it: the singer with real lyrics (its choir sings none today), the
  cubes and cards (KAWAI GRAND, the held winds and strings), mangles, the DSP-88's revision C, the MXA-88's sends and
  key bus, SUBs and motions, chords and the arpeggiator, and a drop into C64 land: a break where the song falls
  through to the STELLATE 84 music driver at 50 Hz (FIFTY HERTZ's world: chords on one voice, PWM lead, its drums) and
  climbs back out. Still a song first, a demo second. Then its karaoke video from the library and the generators;
  then the band songs with words (bossa, jazz, afrobeat, acid house, chant beat).
- **How it is built**: indexed frames in WebGL textures with the palette looked up in a shader; the microcode compiled
  to shaders after the verifier; clips decoded at import. Web and standalone; the plugin can send its program to a
  window.
- **Built (2026-12-08, spec 43.7, 43.8)**: the chip natively and as its own wasm module, bit for bit; the VID tab
  played by the tracks' notes a frame late, moved by the chord track, SYLLABLES and LEVEL followers; nine generators
  (BARS, PLASMA, CYCLE, TUNNEL, STARS, NOISE, CUBE, WORDS, CLIP); the wipe ROM; the master (TRAILS, FRAME ECHO,
  STROBE, SCANLINES); cues (the video lane); clips imported from pictures and films; karaoke's lines and countdown;
  the chip running whenever the song plays. WebGL decided against until the microcode (43.8). Pitch bars built (43.11).
  **Left**: karaoke's live line and score (the microphone and a pitch tracker), "render karaoke" (WebCodecs), the library of public-domain clips, the microcode, and the
  new RIVER with its karaoke video (Paul's to judge).
- Done: the VID tab walked by the UI tests; frame checksums as its goldens; RIVER's karaoke video rendered and
  watched by Paul; the library's credits complete.

## At the very end (Paul, 2026-12-08): LO-RES, accessibility and modern skins

Paul: "Move lo res and accessibility and modern skins to the end." After the VSE-88 and everything above (their numbers
kept, so references to them still hold).

### 3. LO-RES fills any iPhone, and turns on its side

- LO-RES takes the whole screen of every iPhone (SE to Pro Max, notch and Dynamic Island, the safe areas), not a fixed
  frame centred in it.
- **Landscape as the way to hold it**: LO-RES is laid out for the phone turned 90 degrees (a groovebox is wide: the
  16 steps in a row, the keys across). Portrait stays, as the secondary layout. The finger-sized lint runs on both.
- Done: the LO-RES walk runs at three phone sizes in both orientations; screenshots of each in docs/.
- *Progress (2026-12-08)*: the page's phone CSS keeps the grid's own shape (`--ar`), so a phone held on its side gets
  the wide grid (433 at 740x340) filling the height; portrait shows the 16:10 grid across the width. Not yet: the safe
  areas, a portrait layout of its own, the walk at three sizes, the screenshots.
- *Made (2026-12-10, Paul: "Tall grid, smaller targets")*: held upright, LO-RES is 320 wide and 400, 480, 560 or 640
  high (an iPhone's safe area: 560), the transport on top and the tabs below, the page between taller; the canvas fills
  the width (targets about 32 points; on its side, 44). A phone's box is its safe area. Every page, view, card and
  sheet linted at the four heights too; `check.sh full` walks it by touch at 320, 400 and 433 wide and 480, 560 and
  640 high (passing at 560: 528 of 528 routes). iPhone 15 screenshots both ways: docs/lores/iphone-*.png
  (tools/phone_shots.mjs). Spec 13.6. Not yet: pages that use the extra height upright (PLAY's TONE keeps three bars
  and leaves the rest empty).
- *Made (2026-12-10)*: the LO-RES pages put off until now. THE VOICE (SOUND, a VOICE operator: every one of the
  voice's own values, the VOICES list, SAVE); MEMORY's CPU and SYSTEM views (the poll and SYSTEM's lines and verdict
  now the core's, both screens read them); HELP under MORE (a chapter at a time, SHOW ME, BACK; a long press on any
  control offers HELP, the manual at its command). The tutorials stay HI-RES's (their steps are its controls). DESIGN
  waits on its own session.
- *Made (2026-12-10)*: LO-RES VID's controls (Paul: "Yes"). Eight views behind one views button: PICTURE (on its
  side the picture on the left, a tap FULL SCREEN, the four channels' faders, MUTE and SOLO on the right), CHANNEL (the
  picked channel's source, presets, own settings, blend, place, envelope and what plays it), SETUP, CLIPS, LIBRARY
  (the films as running tiles), CUES, WIPES (the family's tiles, a cue's edge) and BLOCKS. Upright every view has the
  picture on top. FULL SCREEN works in LO-RES (a tap leaves; leaving the card leaves it). A master fader's long-press
  RESET no longer hands PERFORM a SMOOTH it doesn't take. Also found by the walk: a click or tap on FULL SCREEN never
  left it (HI-RES too: only Escape did); ADD CUE after bar 999 was refused; a second tap on MORE now scrolls its list to
  the top. The touch walk signs the cable channel off after each gesture, as the HI-RES walk does. 632 of 632 routes by
  touch at 320 and 433 wide and 560 high. Screenshots: docs/lores/iphone-*-vid*.png.

- *LO-RES's words at twice the size, made (2026-12-11, Paul: "All the text in lores could safely be 2x the size at
  least"): docs/STELLATE88.md 13.6.2. The words are Departure Mono 11 at two dots a pixel (22 dots, the desk's size;
  they were 11 dots, about 5 points on a phone) and titles 22; icons and lines stay fine. The grid, the 26 px target and
  the pages' sizes did not change, so the room was made in the layouts: the tab bar's tabs by their names, view tabs
  and the tip card's actions as wide as their words (LO.fitCols), a number box's name beside its value, form text that
  wraps, sheet rows that give the name the room before the hint, drum pad names on two lines, KEYS's drum pads two
  rows of four, REMIX's pads two a row when narrow, PLAY's track name large only on the upright screen. The text lint
  (K.textCheck: words over words, words across a control's edge, by layer) is part of the every-view test. The native
  machine has Departure Mono 44 made from the 22 doubled (ctest s88fonts: the baked 22 is the baked 11 doubled, 1,069
  glyphs); the native app was not built or run here. Found on the way: AUDIO's wordless button, MEMORY's pale words on
  a full bar. Checked: the LO-RES tests, the touch walk on six seeds at 320 wide, every view looked at in Chromium at
  320 by 200.*

### 9. An accessible STELLATE 88 (low vision, blind)

Design first (docs/ACCESSIBLE.md), built on step 8's surfaces and step 6's command declarations. Starting points:

- Its own surface, close to LO-RES's structure (pages, sheets, one thing at a time), drawn as real DOM (headings, lists,
  buttons, live regions) so VoiceOver and NVDA read it, with large type and high contrast for low vision.
- **Navigation**: a fixed tree (SONG > TRACK > PATTERN > STEP / NOTE), the same keys everywhere (arrows move, Enter goes
  in, Escape out, a key to say where you are), the transport always one key away.
- **Notes**: a pattern is a grid you move through by step and by pitch, each move spoken briefly ("step 5, C3, long") and
  heard (the note plays on focus); entering a note by typing its name or playing it; a melody read back as a phrase.
- **Arranging**: the song as a list of sections, each a list of what plays; subs and scenes as named items to move.
- **Sound**: earcons for state (recording, looping), SMART MIX's numbers spoken as words ("the bass is loud").
- What LO-RES learns from it: the where-am-I, the one-key transport, spoken values.
- Done: the design reviewed with Paul **(Paul)**; a first surface that makes a pattern and a song by keyboard alone.
- *Design written (2026-12-08): docs/ACCESSIBLE.md, for Paul's review, with four questions at its end. Nothing built
  until he has read it.*
- *Decided (Paul, 2026-12-08): its own surface; the browser first, the plugin after; planned, not built yet. The plan
  is in docs/ACCESSIBLE.md ("The plan, browser first"). Still open: sound on focus by default, and a musician to show.*

### LO-RES touch routes (2026-12-08)

- The LO-RES touch walk (seed 1988) misses `lane.shape` and `lane.intensity` (new with lane shapes, 4cd4b2e) and
  `insert.keyHp` (missed on some seeds before). Each needs a route a finger finds, or a scripted touch test in
  tests/ui/lores.js; then commands-covered-lores.json regenerated.
- *Done (2026-12-08):* SHAPE and INTENSITY on NOTES's LANES view (INTENSITY once the shape is not STEP); touch tests
  for them and for a keyed COMPRESSOR's KEY HIGH-PASS; the walk passes.

### Modern skins (Paul, 2026-12-07)

- Skins beside the 1988 look: the same pages and commands, drawn modern (flat, high-resolution type and vectors, light
  and dark, the system's own fonts and accent colour), chosen in SETUP and kept per machine, not per song.
- Built on section 8's layers: a skin is a surface (or a theme of one) that only reads the model and runs commands, so
  the 1988 machine stays the default and nothing it does changes.
- Done: at least one modern skin walked by the UI tests as HI-RES is (every page, the layout lint, the tooltips).

## SMART MIX leftovers (2026-12-08: SMART MIX called done at 51 of 61 tracks within 1.5 LU)

- The reverbs' energy computed from the program (review change 6) instead of the measured table.
- The fitted tables (`SmartMixFit.h`, `SmartMixPresets.h`) retired once nothing needs them.
- *Done (2026-12-08): the reverbs' energy from the program. `reverbEnergyDb` renders an impulse through the send
  slot's own program (FxSlotProc, the song's DSP-88 revision) and remembers it by setting: 2 to 19 ms the first time,
  nothing after. The table it replaced was that impulse's energy at DAMPING 50, plus 9 dB, to 0.05 dB; the 9 dB stays as
  one named constant (`REVERB_ESTIMATE_DB`). What moved: other DAMPINGs (a dark hall up to 2.9 dB less), SPRING (about
  2 dB more), REVERSE (0 dB in the table, about +3.7 now), rev C's SHIMMER. s88smartmix: the masters as before (six
  songs 0.1 LU either way), a HALL's energy against the Reverb's own at nine settings, a dark hall under a bright one.*
- *Not done: the fitted tables are still needed. `SmartMixPresets.h`'s trims serve SMART MIX without its meter (the
  calibration tool, `measure: 0`, the spectra test): turned off, s88smarteq's spectra fall from 55% to 52% of bands
  within 3 dB, and to 53% with the meter on, so the meter does not yet cover them. `SmartMixFit.h` holds what the model
  still needs with the meter on: the crests, the knee, the compressor's detector, the DSP-88's three, and the sound
  kinds' levels the meter scales. They go when the spectra are measured too (review 4.5, step 2).*

## VSE-88: the 1988 broadcast workstation look (Paul, 2026-12-08)

Paul: "The type should be a proper font and we should definitely work on an airbrushed treatment as well as lots of
vector grids and swoops and so forth. Think 1988 broadcast workstation. Also we need tons of wipes, countless wipes
with preview icons of their geometry."

- **A proper font for WORDS and the titles**: outline type (a bold broadcast sans and a serif, from fonts we may ship
  under GPLv3), rasterised into the chip's character ROM at several sizes with antialiased edges as palette ramps, not
  the 5x7 bitmap letters.
- **The airbrushed treatment**: soft gradients, glows and drop shadows on type and shapes (the chrome-and-airbrush
  station ident), done in the chip's integer palette arithmetic so the goldens hold.
- **Vector grids and swoops**: perspective floor grids, horizon lines, swooshes and ribbons, lens flares, laser lines,
  as generators that take notes like the others.
- **Wipes without number**: the ROM grows from 32 to hundreds, made by rule (shapes, counts, angles, softness, a
  border's width and colour), each with a preview icon of its geometry on the cue's picker.
- Done: the page and a demo render looked at by Paul; the goldens for each new generator and wipe family.
- Built (spec 43.10): the type ROM (SANS, WIDE, SERIF from OFL fonts, and PIXEL); WORDS's CHROME, AIRBRUSH, NEON and
  SOLID looks; the karaoke lines in SANS; GRID, SWOOP, GLOBE and FLARE; the WIPES sheet with icons of all 372 wipes.
  Then (spec 43.11) a cue's SOFT, BORDER and REVERSE on the WIPES sheet, LASER, and karaoke's pitch bars.
  Left: Paul to look at the page.

## VSE-88: font cartridges (Paul, 2026-12-08)

Paul: "We should add more fonts as cartridges or disks."

- **Font cartridges**: more faces for WORDS and the titles, each a cartridge (or disk) the VSE-88 loads beside its
  type ROM, as the ROM cards are for the sound chip: baked the same way (tools/vse_fontbake.cpp, 4 bits a pixel),
  counted against the card's memory, every face under a licence we may ship with GPLv3 (the OFL; each listed in
  ui/CREDITS.txt). The channel's FONT picks from the built-in four and the cartridges loaded.
- A first set by the station-ident families of 1988: a condensed news face, a rounded one, a script, a stencil or
  techno face, a slab, a monospaced terminal face, a heavy italic for sport. Each download asked for first.
- The song keeps which cartridge and face it uses, and says so if it opens without it.
- Done: the cartridges load and draw with the four looks; a golden per face; Paul has looked at them.
- *Made (2026-12-08): TYPE CARTRIDGE 1 (spec 43.13), the eight faces above from google/fonts (OFL, credited in
  ui/CREDITS.txt), baked as the ROM is, VID's CART 1 slot, the song saying so when it is out; a golden over the eight.
  Paul's look: the specimen artifact "VSE-88 Type Cartridge 1". Not yet: a disk of faces, LO-RES's slot (VID is
  HI-RES's until LO-RES's turn).*

## The doomed workstation, and funnier things (Paul, 2026-12-08)

Paul: "I'd love for us to consider the Stellate as a doomed workstation product that had amazing software for its
era but was a total marketplace failure. Ultimately they strapped on a video card in an attempt to capture the global
karaoke market at the composition source, which failed and became a system for cable TV information stations with a
feed of generated synth music plus scrolling text and ads. Therefore we should start thinking about funnier stuff."

- **The story, written down**: a short history at the head of docs/STELLATE88.md (the launch, the reviews that loved
  it, the sales that did not come, the VSE-88 card and the karaoke gamble, the cable access afterlife), and the same
  voice in the manual, the boot screen's small print, the presets' notes and the demo songs' names.
- **The cable channel**: the VSE-88's last life as a product. A CHANNEL mode: an endless generated playlist from the
  Stellate Band, a text crawl (time, temperature, community notices, a scroll the user writes), ad slots between
  songs (stills or clips with a jingle), a station ident on the hour. It runs unattended, as the stations ran it.
- **Voices** (Paul: "ghost choir, darth, goblins, cocaine, Swedish cook, Mrs. Pig, and Kermie"), as singer
  characters beside 21.7's: GHOST CHOIR (breath, detune, a slow drift apart, a long tail), a masked breather in the
  low register (Paul's "darth"), GOBLINS (small tracts, fast, many, cackling), COCAINE (fast, tense, pushed sharp,
  no breath), SWEDISH COOK (sing-song pitch, rounded vowels, a bounce), MRS. PIG (a diva's vibrato and swoop through a
  snout), and a nasal frog tenor (Paul's "Kermie"). Each its tract, range, breath, vibrato and wobble, levelled. The
  names that are someone else's characters get our own names on the panel; Paul's names stay in this note.
  *Made (2026-12-08, 838f79d; spec 21.7): GHOST CHOIR, BREATHER, GOBLINS, COCAINE, LUTEFISK, PRIMA SOW, POND TENOR,
  each levelled within 2 dB of the TENOR. The story above was made in the same commit (the head of docs/STELLATE88.md).*
- **Effects that were obviously bad in retrospect** (Paul: "What can we do with ping pong that was obviously bad in
  retrospect. Like each effect gets clickier or the balls do a repeating ever faster bounce"). Ideas, each an insert
  or a mode on one we have, in the house manner:
  - PING PONG **BOUNCE**: each repeat comes sooner than the last, as a dropped ball settles, ending in a buzz roll;
    and **CLICK**: each repeat clickier than the last (its attack sharpened, its bits fewer).
  - PING PONG **TABLE TENNIS**: the ball now and then misses the table (a repeat lost) or hits the net (a dull thud).
  - ECHO **LOST IN THE MAIL**: the repeats come back in the wrong order.
  - **WIDER THAN THE ROOM**: a stereo widener that vanishes on a mono cable feed, with a MONO button to prove it.
  - **SPONSOR DUCK**: the music ducks every few bars for an announcement that never comes.
  - **LAUGH TRACK**: a studio audience on the downbeats, or on the drops.
  - **VHS**: tracking wobble, head-switch ticks, a dropout now and then.
  - **AUTO-TALENT**: pitch correction that snaps to the station's key, not the song's.
  - **CATHEDRAL IN A SHOEBOX**: a reverb whose tail swells louder than the note.
- Done: the story in the spec; the voices levelled and tested; each effect with its spec, its test and a demo;
  the cable channel running a night unattended.
- *Done (2026-12-08), all but the cable channel (the VSE-88's own track): the story at the head of docs/STELLATE88.md,
  and its voice in the start-up screen's small print (13.8), the new presets' notes (shown in their tooltips) and two
  demo songs, CHANNEL 88 SIGN-OFF and KARAOKE AT THE MALL. The seven singers (21.7: GHOST CHOIR, BREATHER,
  GOBLINS, COCAINE, LUTEFISK, PRIMA SOW, POND TENOR), each within 2 dB of the TENOR, tested in s88voicetypes. The eight
  effects (37.1: PING-PONG II with BOUNCE, CLICK and TABLE TENNIS, MAIL ECHO, WIDER, SPONSOR DUCK, LAUGH TRACK, VHS,
  AUTO-TALENT, SHOEBOX), each an insert with its spec, its test (s88doomed) and presets. Not done: the manual (roadmap
  11's) has no page for them yet.*
- **Made (2026-12-08), the cable channel:** VID's CABLE view (spec 43.12):
  - SIGN ON plays songs from the band without end, an ad after each one, and the ident on each hour;
  - the chip's new CRAWL runs the time, the temperature, notices and your line along the bottom;
  - no undo steps pile up; a slot that fails is skipped; your song comes back on SIGN OFF;
  - tested with a night on the test's clock (10:40 PM to 6:05 AM).
  
  Not yet: ad clips (the ads are stills). LO-RES's controls: made 2026-12-10.

## VSE-88: text of your own, and scrolling text (Paul, 2026-12-08)

Paul: "Words don't seem to appear on the screen when I feed them from a note track" and "I can't add normal words or
text or scrolling text to the system?"

- *Fixed (2026-12-08): a WORDS channel with no text of its own now shows the word its track sings, held until the
  next (spec 43.14). Typed text still wins. KARAOKE (VID's MASTER view) still shows the singer's whole lines.*
- **Your own text, where you can reach it.** A WORDS channel's text is typed on HI-RES VID's CHANNELS view (a
  channel set to WORDS, its row: WHAT IT SAYS). LO-RES VID says its controls are on HI-RES. A WORDS field on LO-RES's
  VID page is a small exception to LO-RES-at-the-end, and comes with it unless Paul says sooner.
- **Scrolling text.** A WORDS channel gets a SCROLL choice: OFF, LEFT (a crawl, as CABLE's), UP (credits) and
  TYPE (a letter at a time, as a teletype), and a SPEED. Text longer than fits then runs rather than being cut. The
  chip's CRAWL (43.12) already scrolls a line along the bottom; this puts it on any channel, in any font and look.
  Cues can start it, and a note retriggers it.
- **Text on a cue.** A cue in the video lane can set a WORDS channel's text, so a song's titles change bar by bar
  without a track of words.
- Done: each with its spec, a test in tests/vse88.cpp (a crawl the same each time and moving), a golden, and
  KARAOKE AT THE MALL or CHANNEL 88 using it.

## VSE-88, baked: each view a small app of its own (Paul, 2026-12-08)

Paul, after an evening with VIDEO: "It works! But" it isn't fully baked. "This should be a creative space. Think
of each one as a mini app with lots of settings. Be creative even if you don't build them right away."

*Fixed at once (2026-12-08): a fader's drag no longer chops the music (spec 43.14). Using any control on a channel's
strip now brings that channel's card up below (only channel 1's ever showed). The strip's unlabelled bar is now
labelled SHOWS, with a tip (the note playing the channel, and how much of it is in the picture). ENVELOPE with no
track on NOTES says why the channel went dark: the envelope opens only on notes, so with none it stays shut. The
music never stopped in the engine; the stall Paul heard was the whole-song read now gone.*

*Done (2026-12-09, spec 43.15): all six faults below; SETUP (MASTER renamed, with FRAME RATE, SCREEN, PULSE, the
cartridge slot drawn); SOURCE, a page for the picked channel's source, with settings, presets and RANDOM for BARS,
PLASMA, TUNNEL, STARS, NOISE and CUBE; WIPES' TRY; CABLE rebuilt as BLOCKS. Not yet: the wide picture (384 x 216), the
other sources' own settings (CYCLE, WORDS's SCROLL, CLIP, the line art), a draggable envelope curve, a hyperspace jump
on a note, BARS's test-card tone, the clip library (ask Paul first), and BLOCKS's music by bars or by the song's length.*

*Done (2026-12-09, spec 43.16): the rest. The clip LIBRARY (seventeen Prelinger loops, each with its page, title,
year, licence and a note Paul can change); CYCLE, WORDS, CLIP and the five line-art sources with their own settings
and presets; STARS' JUMP on a note; BARS' TONE (only while stopped); the envelope's handles dragged; BLOCKS by
seconds, bars or the song's length; WIDE at 384 x 216 (STUTTER given up for its memory).*

**Faults first (stability), in this order:**
1. CUES "don't seem to do anything": a cue made on CUES must visibly cut or wipe on the picture at its bar, from
   play and from the bar it starts at. A test plays one.
2. CABLE CHANNEL "just doesn't work": music sometimes plays and sometimes doesn't, there is one line, you can't add
   to it, and the text is random. It is rebuilt as BLOCKS (below), not patched.
3. The "BUDGET" slider "doesn't do anything at all", and "the frame text below that is pointless": find both on
   CHANNELS. Each control either does something you can see, or it goes.
4. CART 1 IN "doesn't do anything"; "no place to put carts". A cartridge slot drawn on MASTER, with the cart in it or
   out, and what it gives (its eight faces) shown when it is in.
5. STROBE is dangerous: it becomes PULSE, a soft light swell on the beat, never a full white flash, and never
   faster than 3 a second (the photosensitive-epilepsy guideline). Old songs' STROBE read as PULSE.
6. FULL SCREEN: a button on the picture, and F (Escape to leave). The picture fills the screen at whole-number
   scale, the transport still on the keys.

**MASTER becomes SETUP plus master.** The general settings move here: FRAME RATE, the picture's size (320 x 200 or
the wide 384 x 216), the output's scaling (SHARP, TV, ARCADE), the cartridge slot, the safe-flash limit, and the
master's effects named for what they do (TRAILS: "SMEAR", FRAME ECHO: "STUTTER", with a tiny picture of each).

**Each source a small app.** Every generator gets a page of its own settings, five to ten of them, each with
what it does in its tip, its own presets, and a RANDOM that stays in taste:
- BARS: count, angle, bounce, the colour bars' order, a test-card mode with a tone.
- PLASMA: the palette (picked or drawn), the scale, the turbulence, 1 to 4 waves, a lava-lamp mode.
- CYCLE: the cycle's speed and direction, which colours cycle, a waterfall and a fire.
- TUNNEL: twist, the texture (checks, bricks, stars, a clip), the speed by tempo, the hole's shape.
- STARS: count, depth, warp streaks, the colours, a hyperspace jump on a note.
- NOISE: grain, colour, a rolling bar, the tracking error, a "no signal" card.
- CUBE: the shape (cube, pyramid, ring, the logo), its spin on each axis, wire or solid, how a note kicks it.
- WORDS: the text (and from a track, now), the font, the look, SCROLL (the roadmap item above), the line spacing,
  a typewriter mode, outline width, how each new word comes in (CUT, POP, SLIDE, SPIN).
- CLIP: the clip, the loop, the speed (and reverse), a scratch on notes, the clip's colours remapped.
- GRID, SWOOP, GLOBE, FLARE, LASER: their counts, speeds, colours, and how notes move them (a beat on the sun, a
  swoop per chord, the globe turned by the bass).
Each page also has the channel's envelope drawn as a curve you drag (not four numbers), and a FOLLOW picker in
plain words: NOTES, SYLLABLES, LOUDNESS, a lane.

**CLIPS: a library.** A preset library in the machine of clips already rendered, so CLIP works the moment you pick
it. First our own, rendered by the chip and by tools (a dozen: a clock, a globe of lights, a road at night, rain on
glass, a crowd, a station ident, a weather map, a countdown, a test card, a fireplace, a waving flag of no country,
a pool). Then public-domain clips from archive.org (Prelinger and other public-domain films), cut to 64-frame loops
in the chip's palette, credited. Ask Paul first: names, sources, sizes and licences, before anything is fetched.

**CABLE becomes BLOCKS.** "Give me boxes in a big row where each box opens and is a combo of background, text and
music to play. Let me add those. Then it plays them in a sequence and a loop. I can set the timing per box and set
some boxes to run longer."
- A row of boxes, as big tiles, each showing its picture. + adds one; drag to reorder; DUP; DELETE.
- A box opens to: a BACKGROUND (any source with its settings, or a clip), TEXT (lines, a font, a look, a scroll),
  MUSIC (a song from the band, a pattern of this song, or silence), and its LENGTH (seconds or bars, or the
  song's own length).
- PLAY runs the boxes in order and loops; a box can be skipped, or set to play only every so many loops. Wipes
  between boxes, picked per box. The clock, temperature and a crawl are box types of their own.
- The night-unattended test stays: a loop of boxes runs a night on the test's clock without a fault.

**CUES and WIPES.** A cue's bar and its wipe shown on the song's ruler, with a play-from-here. WIPES lets you try a
wipe on the picture without making a cue (a TRY button runs it once).

## SMART MIX, the old way, smarter (Paul, 2026-12-09)

Paul: "Maybe smart mix needs to go back how it was. I think I preferred that." "The current smart mix is not very
1988. The old one could have gotten smarter."

- *Done (2026-12-09): the screen asks for the model's mix again (`measure: 0`, the band's and MIX's), not each sound
  measured by playing it. The measuring stays in the engine, unused by the screen, for the tests' and the tools'
  comparisons. In the browser either runs in the second engine (ui/compute.js), off the audio thread.*
- **Smarter, in the 1988 manner**: rules a mix engineer of the day would have written on a card, not measurements.
  Each role's place (kick and bass under the vocal, the lead a little forward, pads back), the genre's lean (already
  in `smartMixOpts`), a sound's known loudness from its preset's own note (each factory sound carries its level,
  measured once offline, as a manual's table would), and the arrangement (fewer parts: each a little louder).
- Done: the model alone within 2 LU on the band's demo songs, as fast as now or faster, with a test.
- *Made (2026-12-09): the card's rules, checked. Each role's place (Mix.h ROLE_TARGET_DB: drums, then the voice 1 dB
  under, bass 2, lead 2.5, keys 4.5, pads 5.5), the genre's lean (B.smartMixOpts) and each factory sound's known
  loudness (SmartMixPresets.h, by name and fingerprint) were already there. New: **the arrangement**: with fewer than
  six parts the keys, pads and the rest come forward half a dB a part, at most 1.5 (a quartet's piano or guitar +1;
  opts.arrangement 0 turns it off). **The WAH** reckoned from the part's own spectrum (its band-pass where the pedal
  sits, moved by the level in ENV UP/DOWN) instead of a flat -4 dB (it is +3 to -7 by where it sits): AFROBEAT's
  GUITAR from 3.1 LU off to 0.6. The test (s88smartmix model, in ctest): the model alone, its ops applied and the
  band's four songs rendered: 12 of 16 tracks within 1.5 LU of where it said, 14 within 2, the worst 2.4. Not yet:
  ACID HOUSE's SINGER 2.4 (its COMPRESSOR reckoned harder than it is on that voice; the same settings on CHANT BEAT's
  CANTOR land 0.3), the GRAND PIANO's chords 1.5 to 2 and BOSSA's FLUTE 2.1 (the model under on them). Across all
  fifteen demo songs the model alone: 55 of 76 within 1.5 (CHANNEL 88's HITS, ANNOUNCER and WEATHER, FIFTY HERTZ's
  BASS and TRANCE GATE's RISER are the far ones, next to reckon better).*
- *Made (2026-12-10), the leftovers. The calibration corpus (284 songs, 1,174 tracks) showed no bias by kind (SAMPLE
  +0.2, the compressed VOX LEAD 0.0): the misses were particular. Two things the model did not know, now reckoned, and
  the constants and every factory trim refitted once (s88smartcal --write): **a sample dies away by itself** (each
  sample's K-weighted power in 50 ms frames, Sample::decay, read at its speed): the GRAND PIANO's spread over 47 songs
  from 2.1 to 1.7 SD; and **EFFORT** (the singer's own 4 dB a 50, the velocity moving it, as Speech.cpp's levelK): the
  rock, punk and metal singers were 1.4 to 2.3 under; ACID HOUSE's SINGER from 2.5 to 1.7. Across the corpus 93% within
  2 LU (rms 1.20, was 1.27; the half not fitted on 92%, was 91%). The dead band's move is continuous now (Mix: none to
  1.5, a ramp to 2, then to 1.0 of its place as before; SmartMix.h deadBandMove, the leveller's too), so a second run
  never moves a track a hair past the edge by half a dB. The band's four songs: 12 of 16 within 1.5, 15 within 2, the
  worst BOSSA's FLUTE 2.1 (long held notes reckoned under; the flute across the corpus +0.1).*

- *Made (2026-12-10): **rebuilt on note ranges and instrument function** (Paul: "You're not supposed to measure.
  You're supposed to analyze note ranges and instrument function and mix based on that"). Spec 17. Every factory sound
  is levelled alike, so a part's level is reckoned by rule (its fader, velocities, notes at once, register under C2);
  the EQ from the parts' ranges (cut under the lowest note, the kick or the bass under 60 Hz by how low the bass goes,
  a pad crossing the lead's notes dipped where the lead carries, the build-up where three parts crowd 125-500 Hz); the
  compressor from the velocities' spread. Gone: the model of each sound, the meter, the excerpt, SmartMixFit.h,
  SmartMixPresets.h, SmartEqFit.h, s88smartcal and its corpus, the samples' measured loudness and spectrum (about 3,000
  lines). Every demo song: its parts at their places after one run, a second run moving nothing, under 20 ms. Heard
  on the four BAND songs, before and after (Paul: "Smart mix sounds great"): the rules' numbers stay as they are.*

## Voices you design, the cube singer, and DESIGN (Paul, 2026-12-09)

Paul: "When I change a voice I would expect the voice settings to change -- what are we actually changing? I should be
able to design voices." Today VOICE (`voice.type`) stores only a number on the operator (`voiceType`). Each
character's sound lives in a table compiled into the engine (`VOICE_TYPES`, src/stellate88/Model.cpp): about 21 values
a voice (tract length, range, breath, jitter, shimmer, vibrato depth and rate, wobble, gain, sharp, nasal, round,
bounce, swoop, apart, cackle, speed, tail, the fewest singers). Most are hidden and can't be edited. THE SINGER's
fields sit on top of them and don't move when the voice changes, apart from LENGTH (17.5 is TENOR's own).

1. **A voice is its values, shown and editable.** Choosing a voice writes its values into the singer's own fields
   (one undo step), and every one of them has a field on THE SINGER. A voice is a preset like a sound's (saved,
   shelved, shared, with an `about` line). The engine's table becomes the factory voices, as data. Old songs sound
   the same (a song's `voiceType` becomes its values when loaded). Done: a test that each factory voice, loaded,
   plays bit for bit as before; and a voice made by hand, saved and loaded back.
   *Made (2026-12-09), but for the shelf: a VOICE operator's "voice" holds its 23 values (tract, range and KEEP, AIR,
   JITTER, SHIMMER, VIB X, RATE X, WOBBLE, GAIN, SHARP, NOSE, ROUND, BOUNCE, SWOOP, APART, CACKLE, SPEED X, TAIL,
   FEWEST, BUZZ and WHISPER: ROBOT's and WHISPER's ways are values now); missing, the voice type's from the factory, so
   every older song sings as it did. Choosing a VOICE writes its values in (one undo); VOICE at the top of THE SINGER
   turns it to THE VOICE, every value a field, a change making the voice the sound's own (the type's values written in
   first, one undo). The engine's table is the screen's ("voices"; ui/model.js M.VOICES held to it by
   s88voicedesign). Tests: each of the 20 factory voices written out sings bit for bit as the type alone; a TENOR made
   by hand sings otherwise and the same twice; on the screen, a voice made by hand saved with the song and loaded back
   value for value. And the shelf (2026-12-09): a voice is a preset of its own ("voices"): the factory's twenty, each
   with a line about it (its tooltip), and yours, kept with SAVE THIS VOICE (its type and values, "made from" its
   type). The VOICES menu on THE VOICE loads either (its type and its values, one undo); FILES, PRESETS has a VOICES
   shelf too. Shared as a sound is: in the song, and in the user's presets folder. Test: DIVA loaded and undone; a
   LUTEFISK made by hand, saved, BASS chosen over it, loaded back value for value.*
2. **New voices** (Paul's): SCREAMER, YELLER, SCATTER (scat: fast nonsense syllables, a swoop into each note),
   CROONER (low, close, slow vibrato, a scoop), HOT LADY, ENCHANTRESS, PERSIAN CAT (a sexy jazz singer in Tehran: a
   smoky alto, tahrir's quick yodelled ornaments, the dastgah's modes). Others to try: BELTER (Broadway, chest voice
   high), FALSETTO (disco), SOUL SHOUTER, YODELER, THROAT SINGER (an overtone whistled over a drone: the tract's
   WHISTLE), DEATH GROWL, PUNK SNEER, CHANTEUSE (French cabaret), FLAMENCO (melisma, Phrygian), BLUES MOAN, LULLABY,
   AUTOTUNE (each note snapped, the step audible). With the cube: a voice can also pick its recorded vowels (breathy to
   pressed, one singer's cube or another's), not only shape the throat. Each one tuned by ear: Paul's to judge.
   *Made, first cut (2026-12-09), for Paul's ear: 19 new factory voices, SCREAMER, YELLER, SCATTER, CROONER, HOT LADY,
   ENCHANTRESS, PERSIAN CAT, BELTER, FALSETTO, SOUL SHOUTER, YODELER, THROAT SINGER, DEATH GROWL, PUNK SNEER, CHANTEUSE,
   FLAMENCO, BLUES MOAN, LULLABY, AUTOTUNE (39 in all), each a classic singer's values with its own over them. Five new
   values a voice may take, 0 for the old voices (every one bit for bit): PRESS (the glottis pressed, the effort up),
   GROWL and WHISTLE (under the singer's own), FLIP (two quick turns up and back at each note's start: tahrir, a yodel),
   SNAP (the pitch snapped to the semitone, no vibrato, no scoop). THE VOICE shows all 28 in four columns over the
   square's room. Not yet: SCATTER's nonsense syllables (it sings the words it is given, fast), PERSIAN CAT's dastgah
   modes (the song's scale), a voice choosing its recorded vowels on the cube. Test: s88voicedesign 5.*
   *The rest (2026-12-10): **SCAT**, a voice's value (SCATTER's on): a note given no word sings a scat syllable, the
   same each time (a long note doo, bah, dah; a short one bi, da, dl; the pattern's last a stop, bop, dat), and live
   notes with no lyric sing "doo bi da bah dee da doo bop"; a note's own word still wins. **The dastgahs**: SHUR,
   HOMAYUN and CHAHARGAH as song scales (the engine's, the screen's, the band's) and as tunings on the key with
   their koron (CHORDS' TUNING, a track's on SOUND). **CUBE REG** (semitones, -24..24): on CUBE the recorded vowels
   read from a register that far from the pitch sung (a small voice a higher singer's); the cube's EFFORT axis,
   breathy to pressed, is PRESS's. The ROM has one singer's cube: another singer's is a recording to make. The
   factory voices keep CUBE REG 0 (Paul's ear to set any). s88voicedesign now renders with the ROM's tables (on CUBE,
   as songs sing): each factory voice still bit for bit, SCAT and CUBE REG each heard.*
3. **CUBE the singer's default source**, not KLATT ("The cube voice is excellent"). New songs and the factory singers
   on CUBE; the demo songs regenerated and the goldens re-blessed, once.
   *Made (2026-12-10): a VOICE's engine is CUBE unless the song says otherwise (Model.h Op::engine 3, ui/model.js
   SING_DEFAULTS, the schema's default). No factory sound or demo song named its engine, so every factory singer and
   every demo song's singers are on CUBE now; a saved song names it (the screen writes every field) and keeps KLATT.
   The presets re-levelled (11 singers had fallen about 2 LU; all within 1.5 of -20 again), the demo songs regenerated
   and re-levelled twice, the goldens re-blessed once (20 presets and 6 songs moved, all of them singers).*
4. **THE CUBE as a tab beside THE THROAT** (THROAT | CUBE | SQUARE): the vowel cube drawn in the retro style, its
   three axes named, and where the singer is in it, moving as it sings.
5. **THE THROAT fits its panel.** Today it runs off the top and leaves the rest mostly empty. The tract is scaled and
   centred to fill the box, with its labels inside.
6. **DESIGN: a utilities section of design tools**, each a patch graph of nodes in the machine's retro look (boxes,
   cables, the ROM font; "Computers are fast. I think it'll be fine."). To start: GENRE DESIGN, VIDEO EFFECT DESIGN,
   MUSIC EFFECT DESIGN, MANGLER DESIGN, WIPE DESIGN, VOICE DESIGN. Underneath, the microcode (answered 2026-12-09): a
   small instruction set of DSP and pixel primitives run by an interpreter in the engine (no JIT: plugin hosts and iOS
   forbid it), a block at a time, the same C++ in wasm and native; a compiler in the core from the graph; programs
   that count their cycles against the budget pages; fixed memory, bounded loops. Where they plug in: a USER insert,
   a USER oscillator (per voice, the harder one), a VSE-88 USER generator and effect, a USER wipe and mangle.
   **Locking the microcode is part of a release**: the instruction set stays free to change during development, and
   is frozen (versioned, so a song plays the same forever) at the end, as one of a release's steps.
   Paul (2026-12-09, "Can all effects become microcode?" "Yes"): every effect should be able to run as microcode, from
   block-sized pieces (a biquad, a delay line's read and write, allpass and comb stages, an LFO or sine, gain and mix,
   a short FIR); one simple factory effect first (an echo) held to its C++ by a test, bit for bit; then effect by
   effect, C++ kept where the microcode cannot match it; spectral effects and the large reverbs calling a native
   building block from the microcode.
   *Step 1, the microcode, made (2026-12-09): docs/STELLATE88.md section 49. An interpreter of block instructions
   (chunks of 64 samples; 16 block and 64 scalar registers, 16 biquads, 4 delay lines in 6.4 s; scalar arithmetic,
   biquads, taps and writes, phases, glides, noise, sines, tanh), straight-line (no jumps), verified when it loads
   (operands, constants, memory, version, price) and priced in DSP-88 cycles; a USER insert plays a song's program
   (`song.micro`, the slot's `prog`), its price in `dspLoad`, its output held finite and within +-4. The factory ECHO
   in it (ui/micro/echo.json), sample for sample with the C++ (s88micro), and in the browser bit for bit with the
   plugin (wasm_vs_native).
   Step 2, the compiler, made (2026-12-09): `S88Micro.compile` in the core (ui/os/core/micro.js) from a graph of 24
   kinds of node (IN, OUT, KNOB, NUMBER, BEATS, GAIN, ADD, MULT, MIX, LOWPASS, HIGHPASS, ALLPASS, DELAY, LFO, NOISE,
   DRIVE, SATURATE, CLIP, RECTIFY, FOLLOW, SMOOTH ...) to a program: what goes nowhere left out, loops only through a
   DELAY, registers given back, refusals in words; the core's verifier and price held to the engine's. Tests:
   micro.test.mjs (refusals, order, price, and compiled USER inserts in the browser's engine: IN to OUT bit for bit).
   Step 3, made (2026-12-09): DESIGN, a page of six tools, MUSIC EFFECT DESIGN first: the song's designs (NEW, empty
   or from five factory patches: TAPE DELAY, AUTO-WAH, TREMOLO, RING MOD, DIRT BOX), the patch as boxes and cables on
   a board (drag a node, an output then an input plugs a cable), the node's settings, the four knob names, the price
   and the listing; every edit a `design.*` command in the core, recompiled. On MIX a USER insert's knobs are named by
   its design, which a picker chooses (`insert.prog`), and a pencil opens it on DESIGN. A CONTROL node (KLAST).
   Next (step 4): more factory effects ported to microcode, then the other tools (MANGLER, WIPE, VIDEO EFFECT, GENRE,
   VOICE DESIGN) and a USER oscillator.*
   Paul (2026-12-10): "A real editor and genre editor / A real theme and drum pattern library / A real video and audio
   effects builder tools / Real audio building blocks / We said we'd do those under utils". What there is: COMPOSE
   once let you type a genre's themes and click its drum lanes on a grid, but never saved a genre (the view went in
   bf251e0, 2026-12-06); ui/genres.json holds 516 genres, each with 3 melodic themes (bass, keys, lead), 404 with drum
   lanes (K S C H O T R B), and a tempo, chord cycles, a plan and sounds. The plan, after step 4, on DESIGN:
   - *Step 5, GENRE DESIGN, the genre editor*: a genre of your own from empty or from any of the 516: its three
     themes typed and heard, its drum lanes clicked on a grid, its tempo, chord cycles, plan and sounds; saved to the
     genre list (kept beside the factory's, as a voice is kept on the shelf, so every song can use it), and COMPOSE's
     NEW SONG and MIX IN take it like any other. Its commands in the core, its own manual chapter.
   - *Step 6, THE LIBRARY of themes and drum patterns*: the factory's themes (3 a genre) and drum patterns (404),
     browsed by genre, kind and feel, auditioned, picked into a genre being designed or into a track's pattern; and
     your own saved to it from a pattern or from GENRE DESIGN. One library, on DESIGN, which GENRE DESIGN draws on.
   - *Step 7, the effect builders made real*: MUSIC EFFECT DESIGN's board grown into the tool for every effect (the
     factory's effects opened as patches as they are ported), and VIDEO EFFECT and WIPE DESIGN on the same board with
     the microcode's pixel primitives (a VSE-88 USER generator, effect and wipe), MANGLER DESIGN after them.
   - *Step 8, THE BLOCKS*: the audio building blocks as a toolkit of their own: each node kind with its page in the
     manual and a sound to hear, and blocks you make, a group of nodes saved as one (its own inputs, outputs and
     knobs) and used in any design; then VOICE DESIGN and the USER oscillator built from them.
   - *Stopped here (2026-12-10, Paul: "Stop and push everything to the repo so we can do it later")*, after Paul's
     "Build out the design section! Nothing is done and I can't load existing things!" (each tool to open what the
     machine has: the factory's effects, the 516 genres, the mangles, the wipe ROM's families, the voices; and the five
     unready tools made real). Begun on GENRE DESIGN, not yet on the screen: the band keeps your genres after the
     factory's (`setOwnGenres`, `isFactoryGenre` in ui/stellate.js); the core's commands, written and parked unloaded
     in docs/wip/design-genre.js (open any genre or yours, drum lanes, themes on a degree grid, chord cycles, the
     choices and sounds, HEAR IT, SAVE, DELETE; yours kept as 'genres' presets); `U.design` has `g`, `gdirty`, `gq`,
     `gsel`. Next: move it into ui/os/app (after genres.js in packages.json), draw it (hires/pages/v-design-genre.js:
     the genre list, the drum grid, the three theme grids, the chords, the settings), its manual chapter and LO-RES
     exclusions, GENRE DESIGN ready; then MUSIC EFFECT DESIGN opening the machine's own effects (step 4's ports, or a
     native block for those not yet ported), then MANGLER, WIPE, VOICE and VIDEO EFFECT DESIGN, each opening the
     machine's own first.
   - *Step 5, GENRE DESIGN, made (2026-12-11, Paul: "then work on the roadmap"): docs/STELLATE88.md section 49, at
     its end. The commands out of docs/wip and into the core (ui/os/app/design-genre.js, after genres.js), and drawn
     (ui/os/hires/pages/v-design-genre.js): under the tools the genres to open (yours with a star, then the 516, a
     box to find one, NEW, the bin); in the middle the genre (HEAR IT, SAVE, the drum grid, three theme grids of
     degrees with HOLD and TYPE, the chords a section, eight a row at the most); on the right the settings (tempo,
     swing, the twelve choices) and the band's four sounds. DELETE asks first now. Its own manual chapter
     (ui/manual/genre.json), the first about a part of a page: HELP opens at it from the tool, and its SHOW ME comes
     back to the tool. LO-RES leaves DESIGN out whole, as before, so nothing new to exclude. tests/ui/design.js, the
     walk, and the page looked at in a browser (five states, the toolkit's lints clean).
     Found on the way: the walk bounded its wait for a command on the virtual clock, 6,000 turns of the event loop,
     and a song with a cube takes 24,000 to save on Linux (a fraction of a second: the compression stream works on
     another thread while this one turns), so the walk failed there whenever its path saved after RESAMPLE TO CUBE;
     the wall clock alone bounds it now. And the harness's preset store never deleted and kept two of a name; it
     keeps them as the hosts do.
     With the walk running to its end, the full UI run showed what it had not been able to say since the VSE-88 and
     DESIGN went in (its coverage maps were last written at 610 commands, 2026-12-08; there are 730): FULL SCREEN
     and LEAVE FULL SCREEN could never be walked (FULL SCREEN's gen draws nothing, since the screen it leaves is the
     picture alone), so they are the walk's last steps now, checked as any step; a clip's six text fields, a USER
     insert's design and PERFORM's MORE CONTROLS were reached by luck or not at all, and each now says what it needs
     first (`needs`, as DELETE CLIP and the AUDIO page's commands do); seven of MUSIC EFFECT DESIGN's tooltips broke
     the copy rules (a node's and an output's opened by restating a label, a design that does not compile stacked
     colons), reworded; LO-RES VID asked for two icons at 24 that had no two-dot drawing (SMOOTH, FLIP), drawn; and
     BLOCKS' pager (a second page of boxes, from six on) was a click with no command, now a button of `vid.boxPick` a
     page. Not changed: with exactly 6, 12 or 18 boxes the last page holds only the tile that adds one, and the pager
     cannot show it (it opens the page of the last box); COPY makes the next box meanwhile.
     Not made: THE LIBRARY to pick themes and patterns from (step 6); a theme is still one bar; a genre's colour,
     trim and tone are kept as opened but not shown. Next, as above: MUSIC EFFECT DESIGN opening the machine's own
     effects, then MANGLER, WIPE, VOICE and VIDEO EFFECT DESIGN.*

## Found on the way (2026-12-09)

- **Each track its own random stream** (made, 2026-12-09): `Engine::rnd(t)`, one xorshift per track, the first track's
  starting where the engine's one stream did. A change on one track (CHANT + BEAT's kit) no longer reshuffles every
  other track's draws. Every golden moved once with the CLEAN default.
- **The singer's pitch rode on its draws** (made, 2026-12-09). With another draw a single CHOIR 1 singer's held C2 sat
  18 cents off (s88tune 4: within 8 asked); 3 of 5 seeds failed the tuning tests, the tests' own draw passing. The
  cause, the drift's walk: 0.005 + 0.012 x irregularity, 7 cents SD at REGULARITY 60 and 12 at 0, against the 3.5 its
  comment promised. Now DRIFT_SD 3.5 cents at full REGULARITY and half again at none (WOBBLE as before), and the
  tests every seed tried pass: the vibrato's centring read against its own pitch control (the drift moves that), the
  largest drift 3 SD (10.5), a held note's drift at least 1 cent SD (none reads 0.07). Every singing golden moved;
  the choirs wander less on held notes (Paul's to judge).
  s88voice's JUST played each tuning four times and averaged (one render's draw gave 1.1 against 2.2 dB, just beating
  more); just takes 4 to 9 dB off, the bound 3.
- **A song plays the same each time?** The engine's random streams start once, when the engine is made, so a song's
  draws (the singers' drift, RANDOM, a DRUM's noise) depend on what played before it. Seeding them from the song's
  own `seed` at PLAY would make a song replay identically (and a test vary its draws by the seed); RANDOM would then
  repeat each time round. A design call: Paul's.
  *Decided and made (2026-12-10, Paul: "Yes, seed at PLAY"): at PLAY each track's stream is seeded from song.seed
  (seed 1: the streams a new engine had), the voice cards' slow drift runs from PLAY's sample, not the engine's clock,
  the send effects' oscillators (the reverbs' modulation, the echoes' wow and wander, the chorus family's LFOs) start
  where a new slot's do, and the tracks' memory across notes (the last pitch a glide comes from, the round robin, the
  accent run, the last vowel) starts fresh. Found on the way: a new sung word read the last note's control block and
  the inhale's filter state from whatever its voice sang before (now clean). A tail still ringing at PLAY rings on.
  Test (s88voicedesign 6): the choir played 4 s, stopped, left 30 s, played again: bit for bit; another seed sings
  otherwise. s88playback's perform check now asks 1% of the sound, not 3% (the renders no longer differ by chance: a
  choir's ENV moves it 2.4 to 2.8%). Every demo song with a seed of its own moved once (14 goldens re-blessed).*
- **Our files name every route's destination** (made, 2026-12-09; roadmap 5's "old numeric mod destinations"): the
  presets and the demo songs wrote 3,052 old numbers; tools/make_presets.js and make_songs.js write names now (and
  fail on a number), the goldens unchanged by it. A saved song's old number is still read (the screen's M.destId on
  load, the engine's parser): the one conversion kept, for songs people saved. tools/check_content.js wants names, a
  version 4 song and the voice types there are now.


## VSE-88: three picture programs, layered in the channels (Paul, 2026-12-10)

Paul: *"Add a vintage drawing program and photo editor. It should allow me to add text. Then create a vector animation
program that lets me tween and move things around and move things on a path. Then create a 3d program that lets me
create low poly animations ala max headroom and Utah teapot. You can see how these could be layered and blended in our
channel mixer. Things can still read note events."*

Each program makes a **source** for a VSE-88 channel (43.2), beside CLIP, WORDS and the generators, so its pictures
are layered and blended in the channel mixer like any other (ADD, MULTIPLY, SCREEN, DIFFERENCE, KEY-OVER, opacity, the
wipes), and each reads the channel's notes as the generators do (43.4: pitch, velocity, the envelope, the followers).
What a program makes is stored in the song and counted against the VSE-88's memory, as clips are. In order:

1. **PAINT: a drawing program and photo editor, in the 1988 manner.** A 320x200 picture in the channel's palette
   (256 of 4,096): pencil, brush (sizes and shapes), line, rectangle and ellipse (outline or filled), flood fill,
   spray, a dithered fill, cut and paste a block, flip and rotate a block, zoom (FatBits), undo. The palette edited (a
   colour's 4-bit R, G, B) and **colour cycling** (a range of the palette rotated, as the paint programs of the day did,
   its speed in steps or synced to the beat). **Photos**: an image imported and quantised to the palette (with a
   dither), then retouched: brightness and contrast, posterise, the palette remapped, a crop and a scale. **Text**:
   the type ROM's faces and TYPE CARTRIDGE 1 (43.10, 43.13), placed, coloured, outlined and shadowed, then pixels like
   the rest. A picture is a **still** source; a few of them a **flipbook** stepped by notes (each note the next page,
   or the page its pitch names).

   *PAINT made (2026-12-11, Paul: "I see the image tool as a lot like deluxe paint. Also I'd like the semantics to do
   XYZ rotation of image objects with trails a la deluxe paint animation. Put some thought into the TV graphics
   aspects of the system"; spec 43.18, the chip's side 43.19): a picture is a slot of the clip memory, so a channel's
   CLIP source plays, keys and wipes it as it is; VID's ninth view. Sixteen tools on an icon grid (DRAW, AIRBRUSH,
   LINE, CURVE, BOX, SOLID BOX, OVAL and SOLID OVAL with TV ROUND, SHAPE, DITHER, GRADIENT, FILL, the BRUSH you pick
   up with its flips, turns, sizes, outline and handle, PICK, MAGNIFY, MOVE), three draw modes, every stroke a pure
   function replayed as one undo step. MOVE is the semantics asked for: the brush flown and turned in X, Y and Z in
   perspective over the frames, with trails, STILL, easing, CYCLIC and a palette ramp, eight ready-made moves (SPIN
   IN, SWOOP IN, CARD FLIP, REVOLVE...), a wireframe preview of every step, one undo step for the whole move, on
   integer maths the chip shares bit for bit. The TV: safe areas, the key's checker, interlace twitter marked, the
   colours a composite signal cannot carry marked and MAKE SAFE, the palette's editor (SPREAD, COPY, SWAP, ready-made
   palettes) and colour cycling, which the chip now does too (up to four ranges a clip, by the second or the beat).
   And every channel turns in depth: ROT X, ROT Y, ROT Z and EYE, PAINT's DVE in the chip, pixel for pixel; CLIP
   steps by notes (a flipbook) or by pitch. Built by five hands at once, each in files of its own. Then (2026-12-11):
   TEXT, the chip's own faces set as a brush, outlined and shadowed, placed or flown in with MOVE; MOVE's HOLD, so a
   landed title rests clean; the AIRBRUSH spraying while held still; SOURCE showing a channel's turns. SWAP leaves the cycles'
   ranges where they are, as the paint programs of the day did (a range is palette places, not colours). PAINT on
   LO-RES: VID's PAINT view, the canvas and the panels as rows for a finger. Still to come: photos imported and
   retouched.*
2. **MOTION: a vector animation program.** Shapes (lines, polygons, ellipses, text, and a PAINT picture as a sprite)
   on a stage, each with a position, scale, rotation, colour and opacity. **Keyframes** on a timeline in bars and
   beats, with **tweens** between them (linear, ease in, ease out, and the lane shapes the audio's lanes have); a shape
   **moved along a path** (a curve drawn on the stage, the shape optionally turned to follow it). A key can wait for a
   note: a shape jumps, flashes or starts its path on a note, a velocity scales a move, a pitch picks a position.
   Drawn as vectors, in the chip's colours, at the channel's frame rate.
3. **SOLID: a low-poly 3D program.** Objects made from primitives (cube, sphere, cylinder, cone, torus, a lathe from a
   drawn profile, an extruded letter) and the **teapot** (Martin Newell's 1975 patches, the standard test object of
   the day, tessellated low). Flat and Gouraud shading in the palette, wireframe, a light or two, a camera; keyframes
   and tweens as MOTION's, for objects and the camera. The look: the mid-1980s TV computer-graphics look, chunky faces,
   glossy flat colour, a perspective grid and a sweeping camera (the look only: no existing character, face or show's
   material reproduced). Notes drive it as MOTION's do (a spin on the beat, a head nod per syllable from the singer's
   track's words).

Underneath, the three share: one stage and timeline (MOTION's, which SOLID's keys use too), one way of reading the
channel's notes, and the chip's budget (each counted in pixels drawn and polygons, priced against the frame, as the
generators are). Each is a page of VID on HI-RES in the machine's style; LO-RES later, with LO-RES's turn.
