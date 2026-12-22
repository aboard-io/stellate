# Stellate 88 roadmap

## December 21 · One map, one list

The Studio has its high-contrast design, in SPL drawn by `ui/spl-ui.js`; the machine has its page back at `ui/machine.html`, and every loader reads `ui/os/packages.json`. The [map](ARCHITECTURE.md#the-two-surfaces) says where things are. No sound was changed.

Done since: the Studio installs offline, the 28 modal and drone genres are back on one chord, product names are gone, the presets are all within 0.3 LU of -20 LUFS, and every demo song is made again from its source. RIVER ROAD and KARAOKE MALL were rebalanced in their scripts. `s88level`, `s88songs`, `s88words`, `s88playernet` and `s88micro` pass.

Needs the Mac:

- [ ] **Rebuild `s88engine.wasm`.** Engine changes since the last build reach the browser only then.
- [ ] **Train VOX-ML again:** `tools/vox2_train/retrain.sh`, then `tools/vox2_train/refit/run.sh` on the result ([why](VOICE.md#10-vox-ml-v4-and-its-card-mended)). The trainer's new targets, played straight through a model of the engine's mix, are picked 75 times of 80 by the recogniser, against 78 for the recordings they came from.
- [ ] **`s88golden`:** the hashes belong to the machine type that made them. Listen, then `S88_UPDATE_GOLDEN=1 build/engine/s88golden` there.

Engine tests that fail and need a decision by ear or a fix:

- [ ] `brass-model`: MODEL HORN is 78 cents flat at key 80, three semitones over its range. Its top or the test's limit wants moving. Behind that, a tongued attack takes 80 ms and a breathed one 100, and the test wants them further apart.
- [ ] `articulation`: the contrabassoon at key 49 repeats at half its period as well as at the whole one, so it may sound an octave high.
- [ ] `piano-model`: the level spans 19.5 dB at key 33. See the repeatability item below too.
- [ ] `guitar-model`, `cabinet-racks` and `buchla-modules` take over 100 seconds on a shared machine and were not seen to finish. Earlier, NYLON at key 45 clicked 8.8 dB on release, and a cabinet's pitch ratio was 1.29 for the 1.3 asked.
- [ ] `microops`: one random program of the second batch gives a different last bit when it runs a sample at a time.
- [ ] `s88voice`: OVERSHOOT peaks 6 cents over the note and JUST barely lessens the beating. (Its TUBE cost check wants a quiet machine.)
- [ ] `s88tune 4`: the vibrato starts before VIB DELAY and has half its extent, 24 cents for 49. CHOIR's alto and tenor sing 10 cents flat, CHANT BEAT's two singers 5.
- [ ] `s88voiceprint` (LIVE at rest does not match its print) and `s88cast` (the death metal singer sings at 582 Hz) were not run again.
- [ ] `s88wasmvsnative`: `new-river`, `river` and `trance-gate` differed from the browser's engine by -61 dBFS or less. Run it after the rebuild.
- [ ] `tests/browser/studio-audio.mjs`: a loop with a low-pass insert should lose at least 4 dB of its top by the tenth pass. It loses about 2 to 3. The readings vary with timing, so check the test before the engine.

## December 19 · Studio and string models

Open Learn in the Studio toolbar for Fux, guided practice and the four courses. Energy opens the genre coach with the selected style. Closing a lesson returns to the same curve. Play in Energy runs a separate preview transport. The lesson workspace is the machine's own page, `ui/machine.html`, in a frame. [The two surfaces](ARCHITECTURE.md#the-two-surfaces) says which file belongs to which.

### Next work, in order

1. **Cello transitions and timbre.** The latest Bach BWV 1007 Prelude excerpt has less bow hiss, but the upper line still sounds nasal. On A3 and B3 the fundamental dominates where the Philharmonia references have a stronger second harmonic. Compare matched bow strokes at the same loudness before changing the overall spectral balance again. Measure onset, sustain and release separately. Carry the travelling wave through same-string slurs and test open-string crossings separately. See [bow motion and bridge measurements](BOWED-STRINGS.md).
2. **Piano repeatability.** Reproduce the intermittent sample mismatch at MIDI key 100 in the direct Grand Piano path after changing keys. Compare a fresh engine with a silent gap and a hard reset. Check tails, voice reuse and capture history before changing tolerances.
3. **Shared body.** Check coupling on unison copies and mixed-family Material patches. The current track takes its body profile from the first enabled string operator. Validate independent damping and energy transfer with simultaneous notes.
4. **Learn and Energy.** Verify audible preview, lesson switching, saving progress and audio teardown on phones. The focused browser checks used silent fixtures for the band. The lessons still use the original canvas interface. Adapt the lesson controls and grid to the shared Studio components, especially in portrait.
5. **Studio accessibility.** Extend the picker contrast check to disabled controls, keyboard focus and other skins. Check toolbar reachability at narrow widths.

Focused checks for this checkpoint include `tests/browser/studio-learn.mjs`, `tests/browser/studio-energy.mjs` and `tests/browser/studio-preset-contrast.mjs` with a local Studio URL, plus the articulation, Material, string-contact, capture and performer tests. The native bridge test is in `tests/string-body.cpp`. The full gate was not run.

## December 19 · Instrument performance

The [live player](PLAYER.md) tracks two hands, checks guitar grips and applies measured onset curves. Sound displays finger positions and Material displays inferred gestures. Next, validate transitions against aligned multi-note performances, measure rank-specific wind demand and compare hand assignments against annotated fingerings.

## Checkpoint · December 16

`main` includes the full multi-phase evolution ([Next-Generation Master Plan](archive/2026-12-21/NEXT-PLAN.md), Phases 1–6), rebuilt WebAssembly engine (`ui/s88engine.wasm`), and follow-up polish:

- **Universal Instrument & Synthesis (`BUILT` v2 + `PlayerNet`):** 100 Hz `int8` GRU `PlayerNet` (`src/stellate88/PlayerNet.h`, 5 ROM cards in `ui/cards/*.bin`) trained with BPTT + Adam + STE QAT (`tools/playernet_train/train_cards.mjs`) plus optional WAV corpus extractor (`wav_features.mjs`); melodic `VOX-ML` vocal engine and CV onset intelligibility fix alongside all classic voices; `BUILT` v2 multi-osc synth (`PolyBLEP`, `Supersaw`, `FM`, `Noise`, `ZDF` filters, wavefolder, chorus, Neural-DDSP), full GM-128 (`gm-bank.spl`), 47-zone GM Drum Kit (`gm-drums.spl`), and 7 surreal hybrids wired directly into the `SOUND` preset picker and `SCRIPT` catalog.
- **Notation & Visuals:** Bidirectional ABC 2.2 engine & SMuFL-proportioned vector `STAFF` view in `NOTES` (`ui/os/music/abc.js`), vendored `abc2svg` (`ui/vendor/abc2svg-1.js`, `abc2svg.ttf`) for publication-grade SVG engraving/export, native `Svg88` SDL3 rasterizer (`src/machine/Svg88.h`), `LOOK = PIXEL / SMOOTH` with multi-color `SMOOTH` icons, and updated 24 px drawings (`eraser`, `newnotes`, `stutter`, `studyLeave`, `budget`).
- **SPL, DSP & Pictures:** Modular SPL lexer/AST/analyzer (`tools/spl/`), LLM schema/verifier & `docs/llm/` authoring specs, live `SCRIPT` diagnostics & `use`/`BUILT` v2 Tab-completions, WebAssembly `microRun` routing for expensive live SPL previews (e.g. `vinyl.spl`), and effect pictures covering `FILTER` (LP/BP/HP), `TRANCE GATE`, and `COMPRESSOR` sidechain `KEY`.
- **Studios v2 & Code Health:** `USE ON SONG`, live cable signal flow, Studio Floppy export, 5 flagship studios, regenerated demo songs, and zero errors across `npm run typecheck` (`tsc -p tsconfig.json`, `tsc.worklet.json`, `tsc_ui.mjs`, `os_packages.mjs`, `hig.mjs`).

### Active priorities

1. **Chip & synthesis depth.** Optional real-audio corpus training (VocalSet / OpenSinger / NSynth) via `train_cards.mjs --dataset-dir` to push `VOX-ML` and `DDSP` beyond synthetic targets; add chip regression tests for speed changes, stops, restarts, `DCUBIC` and `BQGATE` across SPL reference, JavaScript and WebAssembly.
2. **Pictures, cubes & playing size.** Add pictures for Send A/B/C, faceplate and rack pages; enlarge the `SCRIPT` picture preview; finish remaining cube follow-ups in [CUBE.md](CUBE.md) (kernel cubes as curves, hover audition, send cubes, SPL movers); draw boot icons and review remaining icon families & screens at playing size.
3. **Studios, learning & repertoire.** Observe first-time uncoached players (full machine and room lessons), continue listening-led tutorial rewrites, add an inline sequencer to the East/West Coast rooms, commission non-Western music rooms, test one-handed Acid on a real phone, and work through the remaining Genre catalogue listening checks below.
4. **SPL panels & localization.** Ship the first real translation from [strings.json](../ui/spl/strings.json) (`S88_LANG=xx`) and extend i18n to `ui/os`; extend SPL-defined panels across notes, voices, effects and video.
5. **Deferred native & plugin release checks.** Native desktop/SDL3 builds, AU/VST3 plugin builds, and retail DAW host verification remain deferred (tracked in [ISSUES.md](ISSUES.md)).

The sections below retain detailed domain checklists and evidence for shipped milestones.

## Genre catalogue

[Review and listening notes](GENRES.md) · [516 genre records](GENRES.tsv)

- [x] Share ten meters and their accent groups across Genre Design, Compose and the genre lessons.
- [x] Expose tuning and ensemble practice in SPL and Genre Design. Check the drone, response and interlock parts after playback expansion.
- [x] Measure [seed variation](GENRE-SEEDS.tsv) across 516 entries. Compare matching bars in Compose and the lesson recap.
- [x] Add the [1793 score game](GENRES.md#a-score-you-can-roll) to Waltz with independent rolls for A and B.
- [x] Trace [inserts, sends and lanes](GENRE-EFFECTS.tsv) through slot changes. Expose insert motion in SPL and check the engine signal.
- [ ] Listen to the [five entries flagged by seed tests](GENRES.md#what-changes-with-the-seed) and review the assumptions of each test.
- [ ] Review the 166 entries with fixed lead rhythm and shape. Identify which rely on a stable line and where a source score shows different treatment.
- [ ] Support independent cycles and unmetered phrases. Let the player choose groupings within a meter.
- [ ] Distinguish instrumental tuning, melodic intonation and ornament. Review substitutes and historical labels with practitioners.
- [ ] Add technique-specific form checks. Start with the gap between the Piano Sonata label and the form it actually uses.
- [x] Add [seven repertoire studies](GENRES.md#dance-scores), MIDI and MusicXML import, hands apart and listening cues that start near the change.
- [x] Give Concert Grand separate hammer, string, board and room controls. Model unison strings and remove inherited pitch vibrato from nine piano leads.
- [ ] Compare the solo keyboard studies with more examples of each dance. Review cross-track piano resonance and repeated strikes.
- [ ] Research [candombe and Azerbaijani mugham](GENRES.md#missing-repertoire) before adding entries.

## Learn by making a piece

- [ ] Record the result of a first-time player completing a piece without coaching. Revise the steps where they hesitate.
- [ ] Rewrite the remaining tutorials and screen text around listening and composing. Connect techniques to music history and give the player a choice they can hear.

[Make a variation](IPHONE.md#make-a-variation) in Acid and Pulse lets players try linked repeats and independent copies on their draft, then points out the first changed hit and waits for playback to reach it in both sections. The [phone walkthrough](../tests/browser/studio-guide.mjs) checks feedback through step 256, follows both playheads to the changed hit, compares both sections in song and loop playback and reverses the edits. A first-time player still needs to try it.

[Listening steps](../ui/tutorials/README.md#follow-a-return-by-ear) in The Return, Minuet and Rock follow the song through section changes. The [browser clock check](../tests/browser/tutorial-listen.mjs) verifies that the spotlight follows a silent three-section song through a shared scene and waits for the ending before offering Next.

All five SPL tutorials now run on both displays. [Rock](../ui/tutorials/rock.json) keeps both pitches of the guitar chord visible and lets the player hear the backbeat before adding guitar. Its [touch test](../tests/ui/lores.js) checks the guitar entrance and a cancelled export followed by a successful retry.

[One Picture](../ui/tutorials/mirror.json) checks the painted frame before the mirror exercise. The [browser check](../tests/browser/tutorial-picture.mjs) draws on both halves, trims the shared edge and finds the earlier dissolve. The touch walkthrough covers the dotted grip and the compact LEN control.

[Acid House](../ui/tutorials/acid.json) follows the player's own bass notes across both touch pages. The [filter exercise](../tests/browser/tutorial-sweep.mjs) waits for a sweep in both directions during playback. The [touch walkthrough](../tests/ui/lores.js) changes an accent in a copied pattern, checks Undo, compares both sections and saves.

[Minuet](../ui/tutorials/minuet.json) now runs on both displays. The [touch walkthrough](../tests/ui/lores.js) checks Setup, preset choices, drawing through a beat, counting pattern repeats and saving. [Save checks](../tests/ui/help.js) cover refused writes and stale replies.

## Read the instrument at playing size

- [ ] Continue the icon review across the remaining families, including the note tools, mixer, effects and video tools. Check every size on its actual button, selected, disabled and playing. Keep the glossary and artwork in sync.
- [ ] Review each screen at playing size. Make the score and picture easy to read, keep controls consistent and remove ambiguous labels. Check both displays, keyboard, pointer and touch.

[Roll artwork](../tools/icons/src/zh-roll.mjs) shows the spacing of the seven drawing choices and four row filters. Both displays preview the chord name and pitches. The picker lists playable roots for pentatonic and blues scales. CHORD follows the section being edited, including its bass notes. [Pointer](../tests/ui/tests.js) and [touch](../tests/ui/lores.js) checks cover preview, length and Undo.

[Mixer artwork](../tools/icons/src/z-effects.mjs) covers all effect choices at 12, 16 and 24 pixels. An empty socket marks OFF. Bypassed inserts keep their own switch symbol. [Icon checks](../tests/ui/kernel.js) compare the rendered drawings at each size.

[Drum pad artwork](../tools/icons/src/zg-drums.mjs) follows the kit in Notes, Play, Mix, Arrange, Keys, Acid and Pulse. [Touch checks](../tests/ui/lores.js) follow a pad between Notes, Sound and Mix and check that choosing a drum leaves a group insert open. [Studio preview tests](../tests/browser/studio-app.mjs) check SPL overrides and the return of the original drawing after unmuting.

## Compose in studios

[Studio controls and host sketches](STUDIO_HOSTS.md) document the Energy editor, the seven score sources, the shared control interface and the screen review. Check how easily a first-time player can predict the gold entry region and recover a previous arrangement with Undo.

- [ ] Play through each room's lesson with someone who has not seen it. Measure where they hesitate (the recap keeps
  touches and seconds per step) and rewrite those steps.
- [ ] Give the East Coast and West Coast rooms a sequencer like ACID LINE's, so a patch can become a part of a song
  without leaving the room.
- [ ] Commission rooms from players of other musics (maqam, dastgah, gamelan, tala), written with them in their own
  terms. The room language has what they need: [a tuning, `tune` and `tuned`](../ui/spl/studios/README.md#rooms-from-other-musics).
- [ ] Two people in one studio: one plays the line, one rides the filter, on two machines or one.

[STUDIOS](../ui/os/hires/pages/v-studios.js) is a page of its own: big tiles, each a room written in SPL
([room words](../ui/spl/libraries/room.spl)) that chooses its instruments and its surface. A room's lesson is a loop:
GOAL, SHOW ME (the machine does it once and undoes it), MY TURN (every touch and key counted, a step met before you
move not counted as done) and RECAP. Progress is kept between visits; LESSON hides it to just play. OPEN IN EDITOR
keeps the room's song in the full machine (a line made in ACID LINE opens on NOTES, in view); LEAVE puts back the song
you had. [Room checks](../tests/ui/rooms.js) cover each.

What you make in a room is never thrown away: LEAVE keeps it as a take and the room opens on it next time (START
FRESH builds it anew). The recap leads with listening, HEAR BEFORE and HEAR AFTER; the touches and seconds a step
took show only on HOW IT WENT. A step met by your own moves, before the lesson asks, is named: YOU FOUND THIS
YOURSELF. MAKE YOUR OWN copies a room's script into the editor; RUN opens the copy as a studio of yours, kept with the
others. HEAR on DESIGN plays a patched design with no track (a voice run LIVE, an effect over the test buzz), and AS I
TURN plays it again after each knob or cable.

[East Coast](../ui/spl/studios/east-coast.spl) and [West Coast](../ui/spl/studios/west-coast.spl) teach patching on
racks built in SPL from the [modules](../ui/spl/libraries/modular) (a big black cabinet and a cream one).
[ACID LINE](../ui/spl/studios/acid-line.spl) teaches slides, accents, sweeps and a line of your own on a sixteen-step
sequencer; [Fux](../ui/spl/studios/fux.spl) teaches species counterpoint on the Notes page. MODULAR puts any rack on an
operator, and ADD MODULE on DESIGN adds a module from the libraries.

The [SPL icon picker](../ui/spl/studios/README.md) groups the six studio drawings together. Script headers and individual controls preview matching artwork as you type. [Editor checks](../tests/ui/spl.js) cover the picker, completion and corrections.

[Acid](../ui/spl/studios/acid.spl) runs from one SPL file on the phone and in the desktop web player. [Studio authoring](../ui/spl/studios/README.md) covers the first layout.

[Studio gestures](../tests/browser/acid-gestures.mjs) keep a drag on its original slider across rows and display the value away from the finger. The empty grid and envelope diagram scroll without changing the song.

[Parameter sketches](../tests/browser/acid-sketch.mjs) cover adding and dragging handles, separate loop lengths, section copies, recording, reset and undo. Each SPL `takebar` uses the same automation lane as Notes. [Gesture tests](../tests/browser/acid-gestures.mjs) check scrolling, off-center drags and keyboard edits on a 64-step curve.

[Section settings](IPHONE.md#make-a-loop-in-acid) distinguish a part default from a curve shared by linked repeats. [Touch checks](../tests/browser/acid-gestures.mjs) cover splitting a repeat with its current value, dragging the line and undoing the split.

[Acid controls](../tests/browser/acid-controls.mjs) cover pitch stripes, restoring rests, mute and solo, the filter and volume envelopes, and recording filter depth. [Chord checks](../tests/browser/acid-chords.mjs) exercise in-key triads, note spellings and the Quality menu. [Editor tests](../tests/ui/kernel.js) cover the same choices in the full editor. [Touch tests](../tests/ui/lores.js) check all twelve keys at 320 × 200 and verify the bass pitch in a flat key.

[Pulse](../ui/spl/studios/pulse.spl) uses the same player with a single drum part. Its SPL file declares the hit, accent, velocity and swing controls. [Studio tests](../tests/browser/studio-app.mjs) exercise menu launch and Script preview. [Phone tests](../tests/browser/pulse-phone.mjs) cover standalone editing and draft isolation.

[Long patterns and repeats](../tests/browser/studio-repeats.mjs) cover editing through step 256, linked returns, unlinking, independent copies, playback and saving. [Independent drum loops](../tests/browser/pad-lengths.mjs) check the last hit in a 256-step row against a 16-step kit, including preview, playback positions and file recall. [Cache recovery](../tests/browser/pwa-mixed.mjs) exercises an older studio missing its chord helpers.

[Section lengths](IPHONE.md#make-a-loop-in-acid) show how many times each part fits and where it stops. Acid and Pulse define the bar and step choices in SPL. [Length checks](../tests/browser/studio-lengths.mjs) cover partial loops, alignment, undo and returning to the selected instrument.

The [studio picker](IPHONE.md#switch-studios) reads SPL metadata for Acid and Pulse and a [table of destinations](../ui/spl/libraries/studios.spl) for Tape, Oscillator, Grains and Loss. [Phone checks](../tests/browser/studio-picker.mjs) cover navigation, draft isolation and opening the selected track.

[Track tools](IPHONE.md#shape-a-part-while-it-plays) load the DSP-88 compiler on demand for Tape, Oscillator and Grains. [Phone tests](../tests/browser/studio-tools.mjs) cover live edits, bypass, undo and saving the chain.

[Live keyboards and pads](../tests/browser/studio-play.mjs) let you hold a note and shape it with a second finger. Tape, Oscillator and Grains open directly on an Acid or Pulse draft. Check the two-finger gesture on a real phone as part of the Acid review.

[Chip readouts](../ui/spl/studios/README.md#set-a-knob-by-name) use the same range and curve in Script, Mix and the phone studios. [Graph checks](../tests/ui/studios.js) cover a changed range and a knob driven by a cable.

[Group capture](../ui/spl/studios/README.md#set-capture-lengths-in-loss) arms empty decks with sends in a single engine command. [Clock checks](../tests/ui/looper.js) cover mixed beat and bar starts, independent durations and stale selections. The phone test reopens two recordings and captures three decks together while preserving a stopped take.

[Two clocks](IPHONE.md#try-loss-studio) follows the actual loop positions in Loss and Looper. [Timing checks](../tests/ui/looper.js) cover reverse playback, late starts and every pair of capture lengths. The phone check follows a four-step and five-step pair to their shared start.

[Capture lengths](../ui/spl/studios/README.md#set-capture-lengths-in-loss) in SPL use the same labels as Record. Tab completes duration names. The [editor checks](../tests/ui/spl.js) cover invalid lengths before a tempo change and Undo across two loops.

[Tape timing](../ui/spl/studios/README.md#type-what-you-hear) follows the song clock in the phone player, both Mix displays and SPL. [Chip tests](../tests/ui/studios.js) measure the four echoes at three tempos and check that changing one insert leaves shared designs alone.

The ten tools share [listening comparisons](../ui/spl/studios/README.md) across the player and both Mix displays. [Mixer checks](../tests/ui/studios.js) cover the studio icons, both settings and independent edits to tracks, pads and groups.

[Playback modulation](../ui/spl/README.md#move-a-loop-control) bends all five machines live. [Audio tests](../tests/s88loss.cpp) measure head motion on Freeze and Recopy at three playback rates and compare two block sizes. [Script checks](../tests/ui/spl.js) cover control completion, unit mistakes and undo. [Song volume](SCENES-AND-LOSS.md#how-much-of-the-original-do-you-want) blends the song under the returns without changing the recording feed.

[Loss](IPHONE.md#try-loss-studio) opens a private copy of an Acid or Pulse draft in a standalone player. The SPL panels share stepped bars and menus across the two displays and the phone. [Capture tests](../tests/browser/loss-phone.mjs) check timing before routing, starting the song from Capture, a single waveform request per take, all five machines, tape speed, solo and copy history. Each [machine](../ui/loss/machines.json) gives a listening cue during Recopy. [Offline startup](../tests/browser/pwa-startup.mjs) covers the extra looper code.

- [ ] Test Acid with one thumb on a real phone, from a blank loop through saving and reopening. Keep the full editor available separately. Try [the inline song](IPHONE.md#make-a-loop-in-acid) with two saved loops. Record a filter sweep, copy a section and try a Mangle and a transition. Check whether players can hear and explain which edits affect one section and which affect the whole song. Leave desktop feature parity out of the phone workflow.

## Build tools in SPL

- [ ] Ask a translator for a first language from [the words](../ui/spl/strings.json) and deploy it with
  `S88_LANG=xx S88_STRINGS=... node tools/build_pwa.mjs`. Then do the same for the screen's own words in ui/os.

SPL scripts are [filed one folder down](../ui/spl/README.md#where-the-files-go) by family (effects/filter,
effects/delay ...) with names unchanged. [The words](../ui/spl/README.md#words-and-their-translations) a script shows
are kept in one list with an id, placeholders and the room each has on screen; a pseudo-translation, a third longer,
passes every catalog check and runs the East Coast lesson ([checks](../tests/spl-strings.test.mjs)).

DESIGN opens a patch on its rack, the cables, and with nothing open offers the machine's own as tiles to open.
New presets were measured against the old in renders through the engine: CONCERT GRAND (twice the velocity range,
string beating, hammer layers), TENOR and ALTO SAX PLAYED (a scoop into each note and a fall off it, dark and breathy
soft, rasping loud) and NYLON GUITAR PLAYED (a recorded attack into a modelled string).

The web machine starts before the sample and table ROMs arrive, and the bundle loses its comments and indentation (a
sixth of its size); `FULL=1` keeps them.

[Effect auditions](../ui/spl/README.md#follow-a-decision) keep the input and sweep running while you edit SPL in Script or Design. Knob and comment edits preserve chip memory. Changes to the circuit crossfade into a fresh chip over four milliseconds. Incomplete lines keep the last working sound.

All eight [factory voices](../ui/spl/voices) play from the keyboard before installation. Hold a key while changing the controls to compare the printed waveform with its first sixteen harmonics. Factory boards and shipped scripts have separate links. [Editor tests](../tests/ui/design.js) check pitch, gain, control order, draft protection and release when leaving the page.

[Drum panels](SPL-PANELS.md#follow-each-drum) use each hit’s row length. [Panel tests](../tests/ui/design.js) compare the audition with rendered SUB events across four kit passes, including a twenty-step pad, and restore selections across 64-step boundaries.

[Studio scripts](../ui/spl/studios/README.md#type-what-you-hear) accept measurements and show the nearest available setting. [Editor tests](../tests/ui/spl.js) check that each displayed value returns to the same position across 33 controls.

[Transition editing](../ui/spl/README.md) connects pad names, listening tips and chip operations through Tab. [Script checks](../tests/ui/spl.js) cover the single-operation pads, line errors and cancelled edits. [Splicer checks](../tests/ui/transitions.js) separate recording from playback in the preview and verify the two-bar edit and Undo.

- [x] Make short SPL examples easy for people and models to adapt ([docs/llm](llm/), `tools/spl/spl_schema.mjs`, `spl_verify.mjs`, and live `SCRIPT` editor diagnostics & Tab-completions).
- [ ] Extend SPL-defined panels across notes, voices, effects and video. Keep selection, audition, apply and undo consistent. Make a new transformation possible with a text file and documented examples.
- [ ] Review the [chip and language plan](archive/2026-12-12/PLAN-MICROCODE-SPL.md) against the running engine. Move remaining suitable native effects and picture operations onto the chips. Compare cost, timing and output for each. [Lava and native Plasma](ARCHITECTURE.md#comparing-picture-programs) match across both display sizes. Keep native Plasma for its lower chip cost and wider range of settings.

[Note edit diagnostics](SPL-PANELS.md#find-a-broken-control) mark the SPL line that created a bad edit and identify its position in the list. [Editor checks](../tests/ui/design.js) cover constructors, handwritten maps, helpers and loop variations.

[Effect controls](../ui/spl/README.md#follow-an-effect-into-the-dsp) link to the SPL lines that read them. The compiler records reads before it combines calculations and counts a line once even when the chip runs it on both channels. The Design and Script editors follow these links without applying the draft.

[DSP register allocation](../ui/spl/README.md#follow-an-effect-into-the-dsp) keeps state and per-chunk controls available across samples. The [compiler checks](../tests/spl.test.mjs) compare a 64-pass calculation with both engines, check the reserved addresses for knobs 5 through 16 and check source locations for register and instruction limits.

[Tremolo](../ui/spl/effects/modulation/tremolo.spl) uses [beatPhase](../ui/spl/README.md#follow-the-beat) to follow song position with BCLOCK. Both displays preview one bar. The program costs 51 cycles, down from 60. Tests cover transport jumps, tempo edits, Undo, clock sharing and the source line of the period calculation.

[Key Swell](../ui/spl/effects/dynamics/key-swell.spl) uses `trackGate` and `trackVelocity` to shape the volume. [Engine tests](../tests/s88micro.cpp) cover overlapping notes, release and first-block inputs. Both Script displays simulate the release and strike strength without saving them in the song.

[Second String](../ui/spl/effects/string/string.spl) reads the latest MIDI note with `trackNote` (KNOTE 2). Both Script displays offer a temporary Test note. [The example](../ui/spl/README.md#let-the-track-tune-an-effect) uses a fixed pitch before the first note arrives.

[17 graph templates](../ui/spl/README.md#wire-a-dsp-patch) and [10 studio tools](../ui/spl/studios/README.md#wire-a-studio-tool) are built from `design.dsp` scripts. [Round-trip checks](../tests/dsp-patches.test.mjs) compare each script with its board and verify diagnostics for broken connections. [Studio checks](../tests/studio-patches.test.mjs) cover defaults, installation and Undo.

25 of 56 machine inserts now open as editable SPL. [VHS](../ui/spl/effects/modulation/vhs.spl) shares two scalar seed operations with Tape. The 40 ms live scope spans audio blocks. Across 101 settings at 44.1, 48 and 96 kHz, with and without resets, the port stayed below 0.00001% relative RMS error through the mixer. It costs 437 cycles per sample. The native insert costs 60.

[Tape](../ui/spl/effects/delay/tape.spl) uses `slideKnob` to smooth Wow and Hiss while Brake changes immediately. [Native comparisons](../tests/s88micro.cpp) cover a partial slowdown, a full stop, a restart and automation across uneven blocks. Native Tape remains available at 60 cycles per sample. The editable version costs 607.

[Conditional expressions](../ui/spl/README.md#follow-a-decision) compile to direct comparisons and selections on DSP-88. Across 13 factory programs and 35 settings at each of 32, 48 and 96 kHz, the JavaScript chip matched every sample from the previous programs. Tape went from 330 instructions to 271 and from 842 cycles to 688. The [machine table](STELLATE88.md) gives the current cycle counts.

[Formant](../ui/spl/effects/filter/formant.spl) moves three resonances together. The chip updates the sweep every 16 samples even when the knobs stay still. Relative RMS error stayed below 0.0004% across 101 settings at 44.1, 48 and 96 kHz with and without resetting between settings.

Ensemble opens [B](../ui/spl/effects/modulation/ensemble.spl) or [C](../ui/spl/effects/modulation/ensemble-c.spl) according to the song. Both use immediate knob changes. Relative RMS error stayed below 0.00001% during a sweep of 101 settings at three sample rates.

[Sponsor Duck](../ui/spl/effects/dynamics/sponsor-duck.spl) uses the DSP clock to release the gain when playback stops. Its seven-beat preview starts on beat 28 and shows the end of bar eight at every setting. [Mixer tests](../tests/s88micro.cpp) cover all twelve period and length combinations, seeks, negative positions and stops.

[Flanger](../ui/spl/effects/modulation/flanger.spl) uses DLOOP for stereo feedback and [Doubler](../ui/spl/effects/delay/doubler.spl) uses BDRIFT for repeatable tape drift. Both run in blocks. Across 101 fixed settings at 44.1, 48 and 96 kHz, relative RMS error stayed below 0.003% for both and for [Transient](../ui/spl/effects/dynamics/transient.spl). The mixer keeps the cheaper native versions. Flanger uses a free-running oscillator and Doubler has a fixed seed.

[Transient](../ui/spl/effects/dynamics/transient.spl) declares `automation 16` to match native knob timing. Changing all four controls every 4,096 samples now gives 0.0017% relative RMS error across 44.1, 48 and 96 kHz, down from 7.2%. Its budget rises from 125 to 156 cycles. The [mixer regression](../tests/s88micro.cpp) also changes all four controls every 128 samples.

[Wider](../ui/spl/effects/space/wider.spl) uses DLOOP for a short delay, cutting the port from 99 to 51 cycles. [Ping-Pong](../ui/spl/effects/delay/ping-pong.spl) uses a fixed list for nine beat divisions and previews nine beats. It costs 167 cycles. Across 2,482,176 samples per effect at three rates, peak differences from native were 2.98 × 10⁻⁸ and 1.19 × 10⁻⁷ respectively. The native inserts cost 32 and 68 cycles and remain the mixer defaults.

[Machine Echo](../ui/spl/effects/delay/machine-echo.spl) matched the native send sample for sample at four settings and three block sizes. A separate sweep of 101 settings across three sample rates matched the previous microcode across 2,482,176 samples. It costs 140 cycles, up from 139. The compiler folds single-precision rounding into arithmetic when the original result is no longer needed.

[Trance Gate](../ui/spl/effects/modulation/trance-gate.spl) reads its pattern from a string. [Chopper](../ui/spl/effects/modulation/chopper.spl) shares a seeded stream across four decisions. [Amp Tremolo](../ui/spl/effects/modulation/amp-tremolo.spl) switches between a free rate and the song clock. Each matched the previous microcode across 2,482,176 samples at three sample rates. Costs rose from 100 to 113, 127 to 135 and 119 to 124 cycles respectively. The build tool no longer contains a separate assembler.

[Crusher](../ui/spl/effects/drive/crusher.spl) holds samples on a rising edge. [Ring Mod](../ui/spl/effects/modulation/ring-mod.spl) uses separate clocks for drift and the carrier. [Lo-Fi](../ui/spl/effects/drive/lo-fi.spl) uses three seeded noise streams. Each matched the previous microcode across 2,482,176 samples at three sample rates. Costs rose from 103 to 107, 49 to 57 and 121 to 128 cycles respectively.

[Autopan](../ui/spl/effects/modulation/autopan.spl) shows both channels over a bar. [Filter](../ui/spl/effects/filter/filter.spl) and [Wah](../ui/spl/effects/filter/wah.spl) expose the chip’s state-variable filter. Across 2,482,176 samples per insert, Autopan and Wah matched the previous microcode exactly. Filter differed on one sample by 4.66 × 10⁻¹⁰. Costs rose from 66 to 78, 77 to 80 and 159 to 166 cycles respectively.

[Compressor](../ui/spl/effects/dynamics/compressor.spl), [Noise Gate](../ui/spl/effects/dynamics/noise-gate.spl) and [De-esser](../ui/spl/effects/dynamics/de-esser.spl) use decibel conversions and block processing. Each matched the previous microcode across 2,482,176 samples. Costs rose from 103 to 111, 55 to 68 and 103 to 109 cycles respectively.

[Drive](../ui/spl/effects/drive/drive.spl) filters the clipped wave. [Exciter](../ui/spl/effects/drive/exciter.spl) filters a parallel signal before and after distortion. Each matched its previous program across 2,482,176 samples at 44.1, 48 and 96 kHz. The shared clipping curve reduced Drive from 85 to 81 cycles and Exciter from 126 to 118. Their original assembler versions cost 71 and 114.

All 14 DSP-88 factory designs now come from editable SPL files. [Chaos Vocoder](../ui/spl/effects/spectral/chaos-vocoder.spl) and [Band Shuffle](../ui/spl/effects/spectral/band-shuffle.spl) use the [band compiler and stereo meter](../ui/spl/README.md#change-the-number-of-bands). Both compile with 1 through 32 bands. Tap a bar on either display to hear its first second in stereo and see its starting centre frequency. At 16 bands, each matched all 2,482,176 samples in native comparisons across three sample rates with and without Input B. Costs rose from 876 to 889 and 829 to 834 cycles. At 48 kHz native medians rose from 219 to 222 and 197 to 200 ns per stereo sample. The separate ported inserts and graph designs remain distinct from this set.

[OTA filter](../ui/spl/effects/filter/ota-filter.spl) and [Diode WDF](../ui/spl/effects/filter/diode-wdf.spl) supply slots 5 and 9. [Saturation](../ui/spl/README.md#hear-saturation-inside-a-filter) works inside feedback loops. The diode solver is an editable SPL function. Both ports matched all 2,482,176 samples across 101 settings at 44.1, 48 and 96 kHz. At 48 kHz, OTA rose from 263 to 285 cycles while the native median fell from 180 to 116 ns per stereo sample. The diode solver now costs 270 cycles, down from 358.

[ZDF filter](../ui/spl/effects/filter/zdf-filter.spl) and [ZDF ladder](../ui/spl/effects/filter/zdf-ladder.spl) supply slots 3 and 8. Both use [stereo iteration and prewarping](../ui/spl/README.md#build-a-stereo-filter). The filter marks the low, band and high positions on its continuous Mode control. Each port matched all 2,482,176 samples across 101 settings at 44.1, 48 and 96 kHz. Filter cost rose from 132 to 136 cycles and ladder cost fell from 272 to 220. With grouped DSP-88 arithmetic, the native 48 kHz medians fell from 73 to 66 and 193 to 164 ns per stereo sample respectively.

[Fuzz 2X](../ui/spl/effects/drive/fuzz-2x.spl) and [Folder 2X](../ui/spl/effects/drive/folder-2x.spl) supply slots 6 and 7. Their [waveform previews](../ui/spl/README.md#watch-a-wave-fold) show both halves of the wave. SPL targets the chip's rate converters at 2×, 4× and 8× and can run at 1×. At the factory settings for rate, each port matched all 2,482,176 samples across 101 control settings at three sample rates. Costs stayed at 190 and 130 cycles. Native medians at 48 kHz rose from 75 to 77 and 55 to 58 ns per stereo sample respectively.

[Look Comp](../ui/spl/effects/dynamics/look-comp.spl) supplies slot 14. Its [detector and delay](../ui/spl/README.md#catch-a-peak-before-it-arrives) use BENV and DLOOP. The mixer keeps the delay through Apply, Run and edits. Unity-ratio tests check both channels at five rates, including 48 samples inside a 64-sample preview block. The native comparison matched 2,482,176 samples at 44.1, 48 and 96 kHz. At 48 kHz the median was 24 ns per stereo sample against 22 ns before. Chip cost is 100 cycles, up from 94.

[Stiff String](../ui/spl/effects/string/stiff-string.spl) supplies slot 11. Its `mono()` input and shared filter histories bring the cost from 135 to 121 cycles. The native comparison matched 2,482,176 samples at three rates and measured 91 ns per stereo sample against 101 ns at 48 kHz. The [partials display](../ui/spl/README.md#see-a-string-go-sharp) uses the frame chip's FFT. The preview test checks that the first peak holds while the sixth moves with stiffness.

[Diffuser](../ui/spl/effects/space/diffuser.spl) uses one [delay function](../ui/spl/README.md#reuse-a-delay-circuit) for six stages. DSP-88 dispatches adjacent delay and transfer instructions together inside SAMPLE. The new program matched 2,482,176 samples across three rates and took 169–170 ns per stereo sample against 205 ns in the 48 kHz native comparison. The published instruction prices give 337 cycles, up from 317. The scope shows the first 160 ms of the full audition.

[Plucked String](../ui/spl/effects/string/plucked-string.spl) supplies factory slot 4. Its [input filter](../ui/spl/README.md#filter-the-input) and fractional delay taps compile to DSP-88 instructions. A comparison across 101 settings at 44.1, 48 and 96 kHz matched all 2,482,176 output samples. At 48 kHz the native median was 68 ns per stereo sample against 69 ns for the previous version. The chip budget rose from 118 to 119 cycles.

[Smoother](../ui/spl/effects/dynamics/smoother.spl) now supplies the factory program, panel and editable source. DSP-88 groups subtract, multiply and add in the sample loop. In a native timing check at 48 kHz with 128-sample buffers, SPL took 67 ns per stereo sample and the retired hand-written program took 81 ns. Changing four controls across 101 settings at three sample rates produced identical samples. [Regression tests](../tests/spl.test.mjs) check the factory output against independent filter equations at 44.1, 48 and 96 kHz.

[Line Enhancer](../ui/spl/effects/filter/line-enhancer.spl) uses the [factory effect workflow](../ui/spl/README.md#add-a-factory-effect). Its input energy check prevents overflow on the full-Speed attack test. It costs 154 cycles, up from 139, and took 97 ns per stereo sample against 96 ns in the same native test. The tone separation test still measures a ratio of 11.49 from a 6.02 input. The compiler copies shared mono outputs after gain and schedules sample history shifts directly.

The compiler moves final mix and gain calculations to block instructions, bringing Smoother from 120 to 108 DSP cycles. Reusing state registers after their last read saves 12 cycles in Lowpass, six in Echo and three in Tremolo.

## Video library decisions

[FFmpeg comparison and host adapter](ARCHITECTURE.md#movie-export) · tested at 25 and 30 fps.

[Three.js comparison](ARCHITECTURE.md#spinning-solid-renderer-comparison) · keep the chip for Spinning Solid.

## Release review

Test fewer primary destinations against composition tasks. Maintain the picture engine and existing hosts. Defer new hosts, plugin distribution, large synthesis additions and library expansion until the existing instrument is coherent. Review licensing, accessibility, reliability and the [issue register](ISSUES.md) before publishing.

[Principles](VISION.md) · [Engineering map](ARCHITECTURE.md) · [Shipped work](archive/2026-12-13/SHIPPED.md) · [Earlier work](archive/2026-12-13/ROADMAP-DONE.md) · [Previous plans](archive/2026-12-12/)
