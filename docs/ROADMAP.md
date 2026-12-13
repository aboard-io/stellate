# Stellate 88

## Current release · Make a piece

- [x] Move the five Help tutorials to [SPL](../ui/spl/tutorials/README.md). Show the target, give feedback and let the player choose Next. Preview edits in Script.
- [x] Start Fux on the two voices. Point out the interval numbers, demonstrate drawing a note and check each edit against the exercise.
- [x] Bring live guidance to Bass, Drums and Harmony. Track progress by bar or chord, keep both Harmony tracks accessible, and check every example and exercise on a phone.
- [x] Show all 68 listening steps on both displays. [Acid](../ui/spl/lessons/acid.spl) uses one SPL action for the console, mouse and touch. Check the wrong step, Undo and returning from More.
- [x] Use the same SPL action for pitch, decay, damping, effect controls and picture timing. Check nine suggestions against the console and Undo on both displays.
- [x] Light the keys in guided note rolls. Read the current chord, pitches and rests from the edited pattern in [Home and Away](../ui/spl/lessons/home.spl).
- [x] Open outgoing transitions from each scene heading. Use Song Order to find and move sections, set bar lengths and play from the selection. Keep the live pads in Perform.
- [x] Guide open-ended edits on both grids using [SPL](../ui/spl/README.md). Check the last pitch in One, both triplets in Three, a kick in Space and the answer in Echo. Follow Undo, Redo and the player's choice of pitch or timing.

- [x] Give Counterpoint an [exercise map](COUNTERPOINT.md#choose-an-exercise). Open any phase and melody by touch, pointer or console. Track 36 separate passes, keep drafts across jumps and show the current row on a phone.
- [x] Connect four studies to longer courses through SPL. [Two Voices leads to Fux](COUNTERPOINT.md), Ground Bass to Bass, Home and Away to Harmony, and Three Against Two to Drums. Check failed writes, edits during saving, reopening copies and the first mark on touch.
- [x] Teach the [five species after Fux](COUNTERPOINT.md) in nine phases. Check all 36 tasks through the course interface. Keep separate drafts, check real note lengths and point back to a moment in the learner’s line.
- [x] Share SPL picture control labels and initial settings between preview and Design. Preserve edited settings when applying the same source again.

- [x] Put twelve editable studies in Help and the console. Start with one pitch and keep the resulting piece.
- [x] Share the DSP instruction table and show the compiled cost of an SPL effect.
- [x] Keep an in-memory song copy for the active study and restore it when undo history expires.
- [x] Open a running SPL effect from a study, change its controls by name and return to the same step.
- [x] Save a finished piece from the study, check before replacing a saved name and reopen after a browser reload.
- [x] Test browser storage failures, retry and reload. Protect edits from stale playback updates.
- [x] Check study playback, undo, return and disk reopening in the [native app](../tests/native/study.s88). Check file writes and processor state restoration in a JUCE test host.
- [x] Check undo, return and playback through both AU and VST3 editors. Interrupt the test host after saving project state and restore the edited music in a new process.
- [x] Add Save & Start. Recover the earlier piece in Files after a Chromium renderer crash and after terminating the native app. [Recovery checks](ISSUES.md#study-recovery)
- [x] Review Notes, Sound and the lesson controls at playing size. Show operator roles in full. Separate leaving a study from stopping playback.
- [x] Draw triplets at their actual onsets in both piano rolls and the console preview. Test selection, touch, movement and undo.
- [x] Keep timing and expression when SHOW changes a pitch at a single onset of the same length. Test the triplet preview, edit and undo.
- [x] Respond to [composer feedback](FIRST-PLAY.md) with The Return, scene and pattern copying, and a view of where a pattern plays. Check live playback and undo.
- [x] Number the sections and highlight the selected scene’s other appearances on both displays. Allow Unlink at the opening and each return. Check that notes stay shared and Undo restores the links.
- [x] [Keep an SPL preview in one section or every return](SPL-PANELS.md#change-one-return) on either display. Copy on commit and undo the copy and edit together.
- [x] Show where a pattern returns in Notes, jump to its bars in Arrange and copy it for one section on either display. Make all 64 patterns reachable. [Desktop tests](../tests/ui/kernel.js) · [Touch tests](../tests/ui/lores.js)
- [x] Place a pattern directly from [Notes](../ui/manual/notes.json) on both displays. Show rests and replacements in USE IN, keep other repeats intact and offer PLACE for unused patterns. Check Undo on both paths.
- [x] Guide the first two sections in Arrange on both displays. Open an empty pattern, count its passes and offer a private copy for a variation. Verify selection and Undo.
- [x] Guide The Return across pages and mark the exact scene controls and cells in Arrange. Check the intended pattern and help the player recover after undoing Copy Notes.
- [x] Follow The Return by touch from Help through Save As. Check the ending after Undo and keep room for the grid at 320 by 200.
- [x] Offer a private copy for the section opened in Notes on both displays. Keep the editor on that section through Undo and Redo while playback changes patterns.
- [ ] Record the result of a first-time player completing a piece without coaching. Revise the steps where they hesitate.

## Scenes, teaching tools and Loss Studio

- [x] Open touch Video on Sequence. Place Paint, Motion and 3D scenes by layer and bar, preview splices on the ruler and trim by dragging or typing a length. Preserve titles and undo across a shared cut.
- [x] Preview a scene on the touch ruler without shrinking the picture. Show the same span, replacement and blocked wipe exits on both displays.
- [x] Select a clip or scrub inside it without adding a wipe. During scene preview, choose the destination in one click anywhere on a layer.
- [x] Type or drag LEN in Sequence on desktop and touch. Use the same `vid.clipLength` command from SPL. Keep captions and wipe settings intact when a cut moves.
- [x] Open Video on Sequence. Choose a scene on each layer, zoom and drag visible handles to trim a span. Check that wipes and titles survive the edit.
- [x] Splice scenes on one layer with Scene at Bar. Move the shared cut, keep wipe settings and titles, then reopen and check the sequence.
- [x] Label pie, bar, line and area charts on the video chip. Compare the preview and WebAssembly frame pixel for pixel.

- [x] Store independent Motion and 3D scenes, browse and name them, then verify 40 scenes over 80 cuts after reopening.
- [x] Save independent Paint animations. Copy a single appearance with its backdrop and wipe. Compare every frame of 40 static cuts at the encoder input.
- [x] Share the scene chooser across displays. Keep one scene button per cue on touch. Group the [clip tools](../ui/spl/clip-mangles) by SPL section and check their icons, placement and actions on both screens.
- [x] Mangle one clip with SPL. Check simultaneous forward and reverse playback and decode an animated WebM with a wipe.
- [x] [Make a film with scenes](SCENES-AND-LOSS.md#make-a-film-with-scenes). Drag a shared edge for a dissolve or SPL wipe. Check backward seeks, the wipe browser and all four layers dissolving eight scenes together.
- [x] Find linked appearances by layer and bar. Save Paint, Motion and 3D variations as editable scenes. Show trim durations in bars and beats.
- [x] Prepare incoming scenes one tick at a time. Check all 60 frames of a two-second overlap with two wipes and two dissolves.
- [x] Mix layers in Sequence. Identify expensive overlaps and cache up to four seconds of ruler preview. Keep broadcast scheduling separate.
- [x] Vary the start, direction and reflection of a scene on each pass. Compare saved Paint and Motion loops with the frames sent to the encoder.
- [x] Preview saved scenes on both displays, including pictures with no clips. Choose a layer and bar while watching. Make placement a single undoable edit.
- [x] Apply the same [SPL clip Mangles](../ui/spl/README.md#change-one-video-clip) to saved generators, titles and SPL pictures. Save variations, check both sides of a splice and compare repeated frames at 25 and 30 fps.
- [x] Copy saved titles, generators and SPL pictures into [editable layer defaults](../ui/spl/README.md#save-a-generator-as-a-video-scene) from Sequence, Generator Settings and touch. Keep linked entrances and verify undo and reopening.
- [x] Save a generator layer as a reusable scene. Preserve existing entrances, wipes, titles and mix. Splice saved generators and titles on the chip.
- [x] Open existing Blocks schedules in Broadcast Playlist. Copy song scenes into the rotation and verify timing, skips, announcements and wipes after reload.
- [x] Show held notes on the selected track and distinguish the chord root from the bass and other tones.
- [x] Light selected keys in Notes. Read intervals and inversions from the written notes on both displays.
- [x] Compare key signatures and the selected chord on a circle of fifths in Chords. Check spelling and touch on both displays.
- [x] Read both counterpoint voices by touch, one bar at a time. Follow a tied note into its resolution and return to that note on the grid.
- [x] [Teach beside the music](SCENES-AND-LOSS.md#teaching-tools-beside-the-music). Link the Counterpoint staves to the roll, keys and correction marks. Follow a tied fourth into a third.
- [x] [Route tracks to Loss Studio](SCENES-AND-LOSS.md#try-a-parallel-capture). Capture four independent stereo blends on a beat or bar on both displays.
- [x] [Copy a sound through digital memory](SCENES-AND-LOSS.md#how-much-of-a-sound-survives-ten-copies). Compare the original, first and latest passes. Check 100 exact copies and print the latest generation.
- [x] [Run a loop through tape](SCENES-AND-LOSS.md#can-you-hear-the-same-flaw-twice). Compare stock, speed and head wear across repeatable passes.
- [x] [Listen to the room](SCENES-AND-LOSS.md#which-sounds-does-the-room-keep). Isolate a pair of surfaces and compare the predicted frequency with a measured impulse response.
- [x] [Move a control on every pass](SCENES-AND-LOSS.md#what-happens-on-the-fourth-pass). Give each machine a beat or hertz clock and preserve the first pass for comparison.
- [x] [Stop all track loops](SCENES-AND-LOSS.md#try-a-parallel-capture). Protect the combined return while keeping the original recording and every completed comparison intact.
- [x] [Reopen a Loss Studio experiment](SCENES-AND-LOSS.md#how-much-of-a-sound-survives-ten-copies). Recover the comparisons and clock phase, then make another copy.
- [x] [Loss Studio playback and export](SCENES-AND-LOSS.md#put-the-experiment-in-a-film). Compare live playback across a scene launch with both film rates. Check 256 tape generations and overdub Undo and Redo.
- [x] [Print to film or cut a disc](SCENES-AND-LOSS.md#what-repeats-on-a-worn-disc). Hear the next groove early, follow the reader across the print and compare recurring damage with fresh noise.

## Next release · Hear how it works

- [x] Add exact durations and reusable phrase transformations. Keep editing separate from pure musical calculations.
- [x] Inspect a transformed note with `trace 1` and an operator with `route A`.
- [x] Let players audition each stage and return to the mix with one gesture.
- [x] Define two playable note tools entirely in SPL. Share the panel across Design and Notes, audition a selection in context and apply in one undo step.
- [x] Compile SPL variations into a repeating SUB. Save the source and controls with the notes. Verify browser reload, source recall, undo and native SUB playback.
- [x] Add and remove notes from a panel. Protect sung notes and voices outside the selection. Show proposed additions and removals on the grid.
- [x] Compare a regenerated cycle with hand-edited variations before replacing it.
- [x] Bind SPL controls to voice, insert and video parameters. Check source edits, live controls and song reloads in the browser UI tests.
- [x] Preview a draft panel before Apply. Let SPL group and order controls while keeping the same knob numbers.
- [x] Narrow the Design sidebar and share SPL playing controls with Sound, Mix and Video on the small display. Check EAST, Echo and Rings with touch controls.
- [x] Check 16-character labels, sixteen-control inserts and shared source and effect settings on the small display.
- [x] Define the 24 transition pads in [SPL](../ui/spl/transitions), including eight multi-step moves. Edit a section, hear the change, undo it and reopen the saved steps.
- [x] Compare Song and Draft before applying a transition. Reopen a standalone move with its original comments, calculations and icon.
- [x] Read optional titles, icons, listening notes and credits from SPL headers. Choose icons on either display and show them in the script library. All 24 transition files include a listening note and pad art.
- [x] Move all eight factory voices, including the drawbar organ, into [SPL voices](../ui/spl/voices). Verify DSP cost, waveform samples and source editing.
- [x] Pair three original studies of rhythm, voice leading and synthesis with [listening notes](LISTENING.md), sources and open composing tasks.
- [x] Publish the studies in [release 3](https://3.stellate.app/). Matched all 13 live lesson files against commit `e37c0917`.
- [x] Select [twelve starting points](../ui/spl/first.txt) by listening across instruments, effects, transformations, pieces and studies. Keep the wider library browsable.

## Compose a whole piece

- [x] Map RIVER. Its 96 bars use 20 sections. The pad has one pattern, the drums have eight. The first chorus grows in four stages and the peak alternates two scenes twice.
- [x] Compare generated forms with RIVER. Give SPL genre authors control over entrances, rests, variations and returning material across sections.
- [x] Listen across seeds. Check that a returning idea stays recognizable, a contrasting middle opens space and a later peak earns its density. Verify editable scenes and saved playback. [The late entrance](RIVER.md)
- [x] Give genres up to eight players. Share role switches while giving each player a sound, theme, entrances and linked returns. Test all eight and audition the six-player [River Form](RIVER.md) with its bell reply and choir against the quartet.
- [x] Let a player change the harmony on a [return](RIVER.md#the-same-voices-a-different-chord). Compare a new chord with the choir doubling the original chord. Show all the players in Compose before making a song.
- [x] Compare [the pause in Beethoven’s Fifth](RIVER.md#who-gets-the-pause) with the two replies in River Form. Distinguish a change of players from a suspension of the shared pulse.
- [x] Compare [Mozart and Beethoven with River Form](RIVER.md#when-a-tune-returns) at specific bars in public-domain scores. Trace register, length and texture. Open the study and return to the same genre draft on both displays.

## The picture, the score and the controls

- [x] Draw each channel’s actual material on the video timeline. Show which clip, Motion drawing or Solid scene is on screen, how it repeats and when a wipe changes it. Give Blocks its own clock and a route back to the song.
- [x] Show compact instrument rows in VID → Timeline → Music with a shared playhead. Keep both the live picture and the source frames visible. [Timeline tests](../tests/ui/timeline.js)
- [x] Make a short film from RIVER. Wipe to Solid at the lead entrance and bring Motion back at the break. Test moving cues and undo. After reload verify four cues, two animation scenes, twenty sections and playback at bar 37.
- [x] Drag the ruler across a wipe in both directions. Verify matching chip pixels with a static source. Keep one Picture row in Arrange for songs with video. Open the same bars in Timeline with Music on and restore the score on return.
- [x] Seek moving generators on the VSE-88 at 25 and 30 fps. Hold feedback history while the ruler is active. Verify that live note envelopes keep moving. [Timeline tests](../tests/ui/timeline.js)
- [x] [Switch pictures](../ui/spl/README.md#switch-pictures) using a strip of scene thumbnails and a named touch picker. Carry SPL titles into Timeline. Show channel assignments separately from the scene being edited.
- [x] Lead the gallery with [1980s Broadcast](../ui/spl/README.md#1980s-broadcast). Share a station mark across an ident, news opener, schedule and keyed lower third. Check title holds, chip output, transparency and Undo.
- [x] Draw bold and italic headlines as editable Motion text. Share the [lettering and station bands](../ui/spl/libraries/broadcast.spl) across all four cards. Check the full alphabet against the video chip.
- [x] Add [over-the-shoulder video, a monitor wall and a keyed shadow](../ui/spl/README.md#put-a-shot-over-a-presenters-shoulder) as editable SPL pixel effects.
- [x] Preserve thin strokes and partial transparency in half-size pictures. Use the VSE-88 BOX2 instruction in Monitor wall and Over the shoulder.
- [x] [Draw broadcast wipes in SPL](../ui/spl/README.md#take-the-next-shot-with-a-wipe). Preview Ribbon, Chevron and Cascade on a private channel, edit their graphs in Wipe Design and use them in cues.
- [x] Give Words four broadcast presets using Type Cartridge 1. Average the full glyph area below half size in Words and Paint. Check all eight cartridge faces at 7 and 14 pixels.
- [x] Use cartridge and disk faces in Motion with palette-aware edges. Spin the [Evening news globe](../ui/spl/pictures/tv-news.spl) behind the stationary headline with adjustable speed, direction and camera tilt.
- [x] Add twelve [1980s picture loops](../ui/spl/README.md#play-a-picture-loop) with SPL controls, hover previews and a shared drawing library. Check solo scene pixels and cycles against the VSE-88.
- [x] Let SPL group loops with `@gallery`. Browse collections and preview each at song tempo. Add four [Optical Toys](../ui/spl/README.md#optical-toys) and a phase exercise. Verify both halves of a four-bar cycle and its return against the chip.
- [x] Play, pause and adjust saved SPL panels directly in Motion and Solid on both displays. Keep Design text, channel routes and hand edits safe. Check Cancel, Update and Undo.
- [x] Preview Motion and Solid scripts beside the source on either display. Scrub paths and poses, define a palette and check scene pixels and cycle counts against the VSE-88. [Four corners](../ui/spl/pictures/pulse.spl) · [Tests](../tests/ui/motion.js)
- [x] Share SPL sliders between note tools and picture scripts. Preview lighting, timing, colour and size, then apply the current picture in one undoable edit.
- [x] Preview factory pixel sources such as [Rings](../ui/spl/pictures/rings.spl) on a private VSE-88. [Compare every byte and the cycle count](../tests/ui/design.js) with the solo channel’s first frame. Apply the preview settings with one undo.
- [x] Draw the first five symbols for Repeat, Copy Scene, Unlink, Motion and Solid. Regenerate the button art and glossary.
- [x] Redraw the transport, Arrange and Video page symbols, full screen, undo, redo, copy, add, remove and delete. Use one source for the drawings and Help. Check the button states at each size and review playback on both displays.
- [x] Edit individual icon sizes in Help with drawing tools, undo, button previews, local storage and factory restore.
- [x] Open the SPL console from Design and try a two-line example. Shrink and expand the command browser without losing selections.
- [x] Browse SPL by topic, section, command and argument. Preview the line before insertion. Group long menus in columns with horizontal scrolling and touch navigation.
- [x] Share icons for showing all sections and closing views. Use compact controls in Script, Help, the model library and the mix report.
- [x] Draw the [selection tools](../tools/icons/src/w-selection.mjs) at 12 and 24 pixels. Show where Paste lands and how many notes fit. Keep the buttons in place as lanes grow and make all 32 lanes reachable.
- [x] Show [mute, solo and bypass](../tools/icons/src/x-mix.mjs) on both displays. Share the engine’s track and group solo rule across Mix, Arrange, Perform and the track lists. Explain how group mute affects the sends in Help.
- [x] Group inserts and sends by sound on both displays. Give every active type desktop and touch artwork and teach FEED with an echo into a hall.
- [x] Keep all 17 Paint tools within one tap of the canvas, including enlarged canvas mode. Share shape artwork with Motion and distinguish keyframes from layer order. [Touch coverage](../tests/ui/lores.js)
- [x] Review [video channel and clip controls](../tools/icons/src/s-video.mjs) on both displays. Show when mute or solo hides a layer and let the player restore it from Source. Keep the Blocks preview in its own view when changing displays.
- [x] Give [drum and step tools](../tools/icons/src/zb-steps.mjs) distinct 12 and 24 pixel symbols. Keep each touch tool selected across track changes. Show ties, slides and accents together and keep the outer octave labels inside the pitch grid.
- [x] Show where each send leaves the strip on tracks, pads and groups. Label PRE and POST on touch, keep effect names beneath their icons and teach the difference in [Leave just the echo](../ui/manual/mix.json). [Touch tests](../tests/ui/lores.js)
- [x] Show which SUB variation is playing, which one is being edited and which one Keep will retain. Review eight boxes and sixteen variations during playback on both displays, including repeat progress and disabled controls. [Touch](../tests/ui/lores.js) · [Desktop](../tests/ui/kernel.js)
- [x] Distinguish pitch edits from zoom in Notes. Show the zoom axis on the roll and lanes, and show whether a semitone shift affects all notes or the selection on touch.
- [x] Preview effect routing during a drag, preserve the chosen order with Reverb Last and put the selected feed under the touch chain. Teach TO MIX and FEED with an echo into a hall.
- [x] Label the stereo meter on both displays. Check silence, cancellation and RIVER during playback. Draw polarity, mono and delay compensation at 12 and 24 pixels. Put Keep beside Mix A and Mix B.
- [x] Illustrate the five [lane shapes](../tools/icons/src/ze-lanes.mjs) at 12 and 24 pixels. Keep the curve visible while changing intensity on touch. Match forward-pass endings for Loop, Once and Ping-Pong.
- [x] Give Place Scene, Save as Scene, In Mix, Splice, Find Clip, Make Independent, Save Variation, Mangle and Adjust distinct 12 and 24 pixel icons. Check the clip controls on desktop and touch.
- [x] Open [Tools](SPL-PANELS.md) in Notes on either display. Give each of the five SPL transformations its own [12 and 24 pixel drawings](../tools/icons/src/ze-note-tools.mjs) and include SPL references in the [icon guide](icons/METAPHORS.md).
- [ ] Continue the icon review across the remaining families, including the note tools, mixer, effects and video tools. Check every size on its actual button, selected, disabled and playing. Keep the glossary and artwork in sync.
- [x] Start the first scene from an empty bar. Preview Paint, Motion and 3D directly from the editor on either display. Keep the proposed layer and bar through another edit and commit only on placement.
- [x] Follow the visible scene across cuts and wipes in Sequence. Open the shared artwork from the layer name or touch Edit, and clear the edit target in gaps. Keep layer defaults in Generator Settings.
- [x] Show saved titles, backdrops and SPL pictures in the same scene menus as Paint and 3D. Sample one beat in, including saved Mangle settings, on a private chip. Compare both video sizes with placed clips.
- [x] Show Paint, Motion and 3D thumbnails when choosing a scene to preview or place. Check scrolling through 91 pictures, edits and undo.
- [x] Group Paint, Motion and 3D under Scenes and distinguish creating a scene from returning to an editor. Use layer names in Motion on both displays.
- [x] Compare a scene alone and in the sequence before placement on desktop and touch. Verify the proposed title, wipe replacement and backdrop against 18 frames after placement at 25 and 30 fps.
- [x] Start a picture from the empty Sequence inspector or try a saved scene at the ruler. Keep all scenes reachable and use the same layer and view names in tips and menus.
- [x] Put Scenes on the touch sequence, show saved pictures in two columns and keep take numbers visible. Separate preview from quick placement.
- [ ] Review each screen at playing size. Make the score and picture easy to read, keep controls consistent and remove ambiguous labels. Check both displays, keyboard, pointer and touch.
- [x] Show voice envelopes and separate insert input, insert output and track levels in Design. Check [pass-through, zero gain, bypass and silence](../tests/insert-levels.test.mjs) and [stale readings](../tests/ui/audition.js).

## Paint a picture that plays

- [x] Start an animated backdrop in Scenes without changing a layer default. Compare twelve chip presets on both displays. Save and place one picture in a single undoable edit from Sequence or SPL.
- [x] Compare saved scenes from Sequence on either display. Keep the chosen layer and bar when switching pictures. Open the linked artwork directly from the touch preview.
- [x] Add colour stencils to both displays. Check drawing over protected colours, inverting the selection, clearing, animation frames and undo. Try **Paint behind a sun** in Help.
- [x] Review the canvas at 1×, 2× and 4×. Show the actual brush under the pointer, its handle and the pixels it will change. Keep a magnified detail beside the full composition.
- [x] Pick up an animated brush from a range of frames. Paint with its sequence, reverse it and set the spacing. Test an outline, a cutout, a stencil and a palette cycle together.
- [x] Add onion skinning and a strip of frame previews. Time a short loop to a beat, watch it on a channel and reopen it with the same palette and timing.
- [x] Give the artist quick keys for switching colours, picking up brushes, changing frames and hiding the tools. Check touch equivalents.
- [x] Turn **Make a beat visible** in Paint Help into a [playable lesson](../ui/spl/lessons/bounce.spl). Let the composer compare the same bounce over one beat and two, then change the landing.
- [x] Preview a colour ramp and its cycling range on the picture before committing. Show which palette entries will change.

## Authoring and the machine

- [x] Keep SPL as the authoring language. [Compare the same controls](STUDIO-EXPLORATION.md#which-language-should-a-person-or-a-model-write) and verify that the Lua graph experiment produces identical DROP microcode. Further comparisons are research only.
- [x] Share [pitch names and numbers](../ui/spl/libraries/pitch.spl) across lessons, courses and ordinary music scripts. Check all 128 keys and give authors a [pocket guide](../ui/spl/POCKET.md).
- [x] Show [the next argument](../ui/spl/README.md#see-the-next-argument) while typing on either display. Export the same library signatures and command arguments through `node tools/spl.js --reference`. [Reference tests](../tests/spl-reference.test.mjs)
- [x] [Trace an SPL effect](../ui/spl/README.md#follow-an-effect-into-the-dsp) in both directions on the large display. Show the draft instructions and cycle count before Apply.
- [x] Compare [written intervals and keyboard distance](SPL-PANELS.md#light-up-the-keys) with a reusable keyboard on both displays. Generate interval qualities from Tonal.
- [ ] Make short SPL examples easy for people and models to adapt. Check common mistakes against the running editor and show the corresponding control or chip instruction when possible.
- [x] Watch every requested drum hit in [Acid House](../ui/spl/tutorials/acid.spl) and [Rock](../ui/spl/tutorials/rock.spl). Mark missing and extra hits from one row definition, explain a wrong row and update progress after Undo and Redo.

- [x] Share script editing and navigation across both displays. Verify long lines, page movement, search, touch editing and cancel.
- [x] Share step switches between note tools and picture scripts. [Peak hold](SPL-PANELS.md#let-the-picture-keep-time) shows a backbeat on both displays. Check rapid taps, preview, Run and undo.
- [x] [Reopen a saved picture](../ui/spl/README.md#reopen-a-loop) with its source and controls on either display. Update the same scene, preserve Paint and channel routing, and offer a copy after manual edits. [Scene tests](../tests/ui/motion.js) · [Touch tests](../tests/ui/lores.js)
- [x] [Switch SPL effects in Mix](../ui/spl/README.md#switch-effects-in-mix) on both displays. Keep program addresses stable when pictures share the bank. Show the program’s icon and controls, preserve bypass and mix, and undo the switch in one step.
- [x] [Edit a shared SPL effect](../ui/spl/README.md#edit-a-shared-effect) from Mix. Follow the selected track, group or drum pad. Keep separate drafts, warn about knob order and update every copy in one step. [Touch](../tests/ui/lores.js) · [Desktop](../tests/ui/design.js)
- [x] Fit all sixteen SPL effect controls in the Mix panel with the program picker, balance and sidechain key above the piano. Check [control order, dragging, undo and reset](../tests/ui/design.js).
- [x] [Apply a revised effect](../tests/ui/design.js) with all 64 slots full. Keep track, group and pad addresses correct through deletion, undo and redo. Offer Use for the design just built in [touch Script](../tests/ui/lores.js).
- [x] Keep [mixer A/B](../tests/ui/kernel.js) in step with Undo, send order, track moves, sidechains and SPL effect deletion. Teach comparison by listening to the drums under a melody.
- [x] Open [SPL note tools by touch](SPL-PANELS.md#open-a-panel-by-touch). Share the preview and action definitions across displays. Show additions in green and removals in red. Check selection, cancellation, Apply and Undo with [Ripple](../tests/ui/lores.js).
- [x] [Revise one saved SUB variation by touch](SPL-PANELS.md#revise-a-cycle-without-losing-your-edits). Open the panel from Script or the console. Compare the saved cycle with the chosen changes and keep unselected repeats through Update and Undo.
- [x] Share [named menus](SPL-PANELS.md#choose-a-font-by-name) between Notes, Script and Motion. Choose a cartridge face on all four broadcast cards, keep the selection in the scene and reopen it on either display.
- [x] Edit station letters and captions through [SPL fields](SPL-PANELS.md#let-the-player-write-the-caption). Fit the letters to their ribbon, save the text with the picture and reopen it in Motion on both displays. [Disk and keyboard tests](../tests/ui/motion.js) · [Touch tests](../tests/ui/lores.js)
- [x] Define sliders in [SPL wipe graphs](../ui/spl/README.md#make-a-nine-slat-wipe). Edit the edge on a paused frame, reset, change channels and reopen the saved controls on either display.
- [x] Preview video controls with their SPL groups, order, switches and units on both displays. [Sundown](../ui/spl/README.md#give-a-picture-its-controls) demonstrates a stepped radius and a moving reflection. Hold the paused frame while adjusting settings and scroll long panels independently.
- [x] [Preview an SPL voice](../ui/spl/README.md#hear-a-voice-before-you-use-it) before Run. Share the factory graph builder and Table's harmonic view. Try the controls on both displays, hear one cycle repeated at a fixed pitch and keep the settings through Use and Undo.
- [x] [Preview SPL effects](../ui/spl/README.md#preview-an-effect) on both displays. Compare a hit or buzz through a private DSP against the dry signal, follow beat lines and keep edited settings through Run and Use.
- [x] Define [adjustable video tools](../ui/spl/README.md#change-one-video-clip) in SPL. Give six Mangles sliders on both displays and compare the applied clip with a direct script run.
- [x] Pair [named choices and sliders](../ui/spl/README.md#change-one-video-clip) in clip tools on both displays. Preview the turn or freeze, compare the same frames, apply and undo once.
- [x] Preview [SPL clip Mangles](../ui/spl/README.md#change-one-video-clip) in the mix on both displays. Compare the current clip with a draft, switch tools, cancel or apply in one edit. Keep live performance immediate.
- [x] Compare velocity edits with the SPL `levels` display on both screens. [Moving accents](SPL-PANELS.md#move-the-accent) can count attacks or grid steps and save alternating dynamics as a SUB.
- [x] Let [SPL note panels](SPL-PANELS.md) choose what stays selected after Apply. Restore the original selection on Undo and the result on Redo.
- [x] [Save picture takes](../ui/spl/README.md#keep-two-takes-of-a-picture) from Script into Scenes on both displays. Share identical programs, preserve layer defaults and cuts, and undo a take in one step.
- [x] Reopen a saved SPL picture from Scenes or Sequence. Update linked clips together, preserve their wipes and Mangle settings, and isolate graph edits from other takes and layer defaults.
- [x] [Build a title in Scenes](../ui/spl/README.md#set-a-title-over-a-moving-picture) with SPL lettering, font, finish and entrance controls on both displays. Match the solo frame, retain missing fonts and edit linked titles together.
- [x] Return from Script to Sequence after saving a title, backdrop, picture or Motion scene. Preview an unplaced take at the chosen bar and layer. Return to the selected clip after updating a linked scene.
- [x] Page through longer SPL clip panels on both displays. Test [Shuttle](../ui/spl/clip-mangles/22-shuttle.spl) across six controls, comparison, one-step undo and the same file in Script.
- [x] Reopen a clip’s current timing and picture settings with [Adjust](../ui/spl/clip-mangles/23-adjust.spl). Read saved variations with `here.clip`, preview changes on both displays and keep other appearances intact.
- [ ] Extend SPL-defined panels across notes, voices, effects and video. Keep selection, audition, apply and undo consistent. Make a new transformation possible with a text file and documented examples.
- [x] [Reopen a saved backdrop](../ui/spl/README.md#return-to-a-saved-backdrop) in Script from a clip or the scene preview. Show the linked clip count, keep the seed, update in one undo and reject stale edits. Check a shared scene and an independent copy after disk recall.
- [x] Define [backdrops in SPL](../ui/spl/README.md#make-a-backdrop-in-spl) and share the settings with the generator presets. Preview a private chip on both displays, write slider edits into the text and save a scene without changing the sequence.
- [x] Move [five VSE factory patches](../ui/spl/README.md#draw-with-the-pixel-chip) into editable SPL. Match the previous instructions and costs, verify clip reflections against the native chip and keep palettes through a Design text edit.
- [x] [Edit an installed source, effect or wipe](../ui/spl/README.md#edit-a-channels-program) directly from VID or Script on either display. Keep knob changes local, copy shared designs only when the program changes and undo the whole edit in one step.
- [x] [Compare a pixel effect](../ui/spl/README.md#compare-a-pixel-effect) on the same paused frame. Choose the channel in Script on either display. Match solo bytes and costs for a generator, text, clip, Motion and a pixel program. Verify Run and Undo.
- [x] Schedule VSE microcode by frame, column, row and pixel. Show how often each step runs and trace its inputs in Design. Check both picture sizes against the scalar interpreter and compare the live chip budget with SPL.
- [x] Rebuild the default Plasma source as [Four waves](../ui/spl/README.md#follow-four-waves). Compare both picture sizes, pitch, seeds and speeds with the native source. Try a different channel on either display without losing draft settings.
- [x] Move the [32 classic wipes](../ui/spl/wipes) to editable SPL. Keep cue numbers and check every pixel at both sizes. [Change the blades on Pinwheel](../ui/spl/README.md#change-the-blades-on-pinwheel) to try it.
- [x] Open a classic wipe or a channel’s own design from Wipes on both displays. Keep the selected shape visible across page sizes. Try the cue with its channel, direction, colour and edge.
- [x] Define the 40 Linear, Bar and Clock variations in [three SPL files](../ui/spl/README.md#turn-an-edge-or-a-clock). Compare both video sizes with the original shapes and use the same ramp in Design and Wipes.
- [x] Move the remaining 300 wipe shapes into [SPL](../ui/spl/README.md#make-a-nine-slat-wipe). Compare all 372 maps with the original renderer at both sizes, keep the cue names and check an edited variant after reload. Dispatch pixel operations once per scanline.
- [x] Port the round [Tunnel](../ui/spl/README.md#fly-through-a-tube) to 58 editable VSE instructions. [Compare](../tests/vse88.test.mjs) all RGBA bytes across 64 frames at both sizes, including rotated palettes, rings and checks. Keep native for the other textures and shapes and its lower cost (3 vs 4 cycles per pixel). Local Node/Wasm median tick times at 320 and 384 pixels were 1.05 and 1.36 ms native, 2.12 and 2.74 ms SPL, over 100 measured frames after 20 warmups with one channel, seed 2 and speed 64.
- [x] Port Cycle’s diamond and square fields to [Diamonds](../ui/spl/README.md#turn-a-diamond-into-a-square). Compare every RGBA byte over 96 frames at both widths. Verify touch edits, Run and Undo. The 55 instructions cost three cycles per pixel in addition to mixing. Native Cycle charges only for mixing. Local Node/Wasm median tick times at 320 and 384 pixels were 0.62 and 0.78 ms native, 0.83 and 1.07 ms SPL. Measured 100 frames after 20 warmups with one channel, seed 2, speed 64 and the patch’s initial settings.
- [x] [Record controls into SPL](../ui/spl/README.md#record-a-control-as-spl) for clip transformations, video layers, Motion poses and Loss Studio. Show the function in Script, replay it in one undo step and export a text file.
- [x] Separate wave motion from palette cycling in [Surf](../ui/spl/README.md#move-the-water-or-the-colour). Compare 96 frames with Cycle Waves at both widths, verify held colour and drift, and distinguish the target layer from its old picture in Script.
- [x] Open [Spiral and Marble](../ui/spl/README.md#follow-a-stripe-around-the-centre) as editable VSE pictures. Compare 240 frames against Cycle at both widths. The graphs use 60 and 63 instructions respectively, each costing four cycles per pixel before mixing. Keep Cycle for lower-cost playback.
- [x] Mark linked clips across layers in Sequence. Jump between them by layer and bar from the linked count or the chain on touch.
- [x] Save a copy while editing a linked chip picture, title or backdrop. Keep the original clips intact, then preview the copy at the chosen cut and replace just that clip.
- [x] Open [Chip Pictures](../ui/spl/README.md#save-a-generator-as-a-video-scene) from Scenes or the touch sequence. Preview an SPL generator on the selected layer and return to the chosen bar before placing a clip.
- [x] Give all four Tunnel shapes and all five textures an editable example. [Petals, Marquee and Brickwork](../ui/spl/README.md#change-the-walls-of-a-tunnel) match [240 native frames](../tests/vse88.test.mjs) at reference settings. Each uses five cycles per pixel. Keep the three-cycle source for layering.
- [x] Define the eight video palettes in SPL. Use their names in picture scripts and show chip colours in Design previews.
- [ ] Review the [chip and language plan](archive/2026-12-12/PLAN-MICROCODE-SPL.md) against the running engine. Move remaining suitable native effects and picture operations onto the chips. Compare cost, timing and output for each.
- [x] Share command arguments across the browser, console and editors. Check spelling while typing. Complete local, chip and imported names with [Tab on both displays](../ui/spl/README.md#complete-a-word). Trace [Tremolo from SPL to the DSP](ARCHITECTURE.md#from-source-to-the-dsp).
- [x] Share [editing rules](../ui/os/app/spl-editor.js) and [the source field](../ui/os/hires/spl-editor.js) across Script, Design and Genre Code. Check hook signatures, hide stale previews and preserve selections when an edit exceeds the size limit.
- [x] Compare a reflection after one bar and two in One Picture. Check both sides of the dissolve, shorten the opening clip and recover the timing after Undo.
- [x] Follow One Picture by touch from a blank canvas to a dissolve. Show the requested SPL tool first, compare the reflected clip with the original and recover from Undo.
- [x] Teach scene reuse with [One Picture](../ui/spl/tutorials/mirror.spl) in Learn, VID and Paint. Highlight the target bar and check the second clip independently. Add contextual help for the score, Fifths and Loss Studio.
- [ ] Rewrite the remaining tutorials and screen text around listening and composing. Connect techniques to music history and give the player a choice they can hear.

## Release review

Test fewer primary destinations against composition tasks. Maintain the picture engine and existing hosts. Defer new hosts, plugin distribution, large synthesis additions and library expansion until the existing instrument is coherent. Review licensing, accessibility, reliability and the [issue register](ISSUES.md) before publishing.

[Principles](VISION.md) · [Engineering map](ARCHITECTURE.md) · [Previous plans](archive/2026-12-12/) · [Earlier work](ROADMAP-DONE.md)
