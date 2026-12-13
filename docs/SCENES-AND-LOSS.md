# Scenes, teaching tools and Loss Studio

## Make a film with scenes

A **scene** is a picture you can play. A **clip** is one appearance of it in the sequence. A **layer** holds clips. A scene can come from Paint, 3D, Motion, a camera image, type or an SPL picture program. Give each instrument its own Edit button and controls.

**Available now** — Select a layer number in Sequence, click the ruler, then choose **Scene at Bar**. Repeat on a later bar for a cut. Drag the shared edge to move the cut. Select an entrance and choose **Change Scene** to keep its timing and wipe. Choose **Layer Default** to return to the layer’s picture. For a wipe between two pictures, put the incoming picture on the layer above and wipe it in. New Paint, Motion and 3D scenes have their own palettes and leave the eight sprite slots free. Each painting holds up to 64 frames. Click the name above the controls to rename a drawing. Scripted scenes take their titles from SPL. The arrows beside the thumbnails browse four pictures at a time.

Select a cut or wipe-in to see the scene name and clip count. **Edit Scene** changes every linked appearance. **Make Independent** gives this clip its own drawing, frames and palette. For example, place the same painting twice, make the second appearance independent and change the sky to dusk. The first appearance keeps its daylight colours.

**Mangle** changes just the selected appearance. Try **Backspin** on a second clip of the same scene. Its first beat plays backward at double speed, mirrored. **Bypass** shows the original and **Restore** brings back your changes. Combine speed, offset, repeat, reverse, hold, mirror, crop and colour cycling in [SPL](../ui/spl/README.md#change-one-video-clip).

The sequence stores up to 8,000 events across four layers and 1,000 bars. We tested 40 independent scenes placed twice each, reloaded the song and compared the rendered frames in reverse order. A separate test reopens 40 alternating Paint and Motion scenes and compares all 1,200 frames sent to the encoder with the expected images. It uses static scenes to detect a cut that lands even one frame late.

**Next steps**

1. Open Video on the sequence. Make a scene, name it and see its thumbnail. Put it on a layer. Drag either end of the clip to trim it. Show the new length in bars and beats. Keep the source intact.
2. Prefetch upcoming cuts. Extend the animated WebM check to overlapping scenes.
3. List linked appearances by layer and bar.
4. Use a cut at a shared edge. Drag an overlap for a dissolve, or choose a wipe from the SPL transition browser. Show the transition on the overlap. Scrub both ways to check the exact frame. Place another scene above for a title or overlay. Give each layer visibility, opacity and blend controls.
5. Vary the transformation on each pass. Save a favorite variation as another scene.
6. Keep hardware channels as render resources. Surface their settings in the mixer when needed. If simultaneous scenes exceed the real-time budget, show which layers are affected and offer a cached render. Never drop a layer silently.
7. Import existing channel settings, cues and wipes into the sequence. Compare a frame before, during and after each transition. Keep Blocks accessible as a separate broadcast playlist while it still supplies wall-clock scheduling, announcements and automatic rotation. Retire that editor when a playlist of scenes covers those jobs and existing schedules can be opened.

Check each stage with pointer, keyboard, touch, Undo, save and reopen. A first-time player should be able to put a painted title over a moving scene and shorten it without learning about generator selection or channel assignment.

## Teaching tools beside the music

- [ ] **Keyboard.** Light the pitches sounding on the selected track. When exploring a chord, distinguish the root, chord tones and notes actually held. Respect inversions, sustain, octave and transposition. Clear lights on release, Stop and track changes. Use shapes alongside color.
- [ ] **Circle of fifths.** Offer it when exploring keys, chord relationships or a modulation. Anchor it to the current key. Show major and relative minor, the current chord and the adjacent keys. Select a sector to inspect its spelling. Changing the song requires an explicit action.
- [ ] **Notation.** Start with a linked reading view in Counterpoint. Show the cello and oboe on separate staves with aligned beats, ties across bar lines, rests and correctly spelled accidentals. Clicking a check mark should locate the same moment in staff, roll and keyboard. Verify a suspension and its resolution before expanding to the rest of the instrument.

Keep each view optional. Ask one question the player can answer by listening, then let the display explain what they heard.

## Loss Studio

An experiment with what survives repeated copying. The reference points are GRM and Alvin Lucier’s *I Am Sitting in a Room*. Begin with the player's own recorded sound. Let them hear the original, one pass and the accumulated copies at matched levels.

- [ ] **Routing.** Send several tracks at independent levels into one machine, or send one track to several machines in parallel. Give each a return, monitor, solo and bypass. Draw the path from input through the loop to the return. Keep automatic feedback local to each machine.
- [ ] **Clock.** Record on the next beat or bar. Choose a loop length in beats, bars or subdivisions. Offer capture once, overdub, recopy each pass, freeze, clear and print to an audio clip. Show playhead and generation count. Preserve phase across tempo changes and scene launches. Compare real-time and offline renders at loop boundaries.
- [ ] **Digital memory.** Model sample rate, bit depth, quantization and interpolation. Include an exact-copy setting and prove it stays unchanged over 100 passes. Apply conversion inside the recopy path so losses can accumulate.
- [ ] **Tape.** Choose tape formulation, speed, bias, head wear, saturation, hiss, wow, flutter and dropouts. Separate stable machine traits from changes on each pass. Provide repeatable random seeds for renders.
- [ ] **Room and other media.** Re-record through a room response on each pass. Compare how resonances emerge with tape and digital loss. Explore optical film and worn disc later.
- [ ] **Control.** Define machine panels, parameter ranges and modulation targets in SPL. Run the copying paths on virtual chips. Connect tempo-synced or free-running LFOs to feedback, head position, speed, filtering and media traits. Smooth changes, keep loop boundaries continuous and make clock reset explicit.
- [ ] **Containment and recall.** Bound the feedback gain, remove DC and protect the output against nonfinite samples and runaway level. Include a single stop-all control. Meter input, recopy and return separately. Save recordings, machine state and modulation with the piece. Test silence, impulses, long feedback runs, interrupted capture, Undo, save/reopen and deterministic export.
