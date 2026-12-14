# Scenes, teaching tools and Loss Studio

## Make a film with scenes

A **scene** is a picture you can play. A **clip** is one appearance of it in the sequence. A **layer** holds clips. A scene can come from Paint, 3D, Motion, a camera image, type or an SPL picture program. Give each instrument its own Edit button and controls.

Stop playback and open **Scenes**. On touch, open **Layer** and tap the eye beside **Set Scene**. Choose a saved picture to loop its first bar silently, up to four seconds. Change the layer and bar while you watch. **Place Scene** starts a new clip. **Replace Clip** keeps the existing entrance and wipe. Close the preview to leave the sequence alone. Even after you remove the last clip, the scene stays here.

**Cut on the ruler** — Select a layer number in Sequence, click the ruler, then choose **Scene at Bar**. Repeat on a later bar for a cut. Drag the shared edge to move the cut. Select an entrance and choose **Change Scene** to keep its timing and wipe. Choose **Layer Default** to return to the layer’s picture. Drag the amber tab above the cut to extend the first picture into the second. Choose **Dissolve** or **Wipe** on the incoming clip. The wipe browser plays the transition with both scenes and pauses halfway for edge adjustments. New Paint, Motion and 3D scenes have their own palettes and leave the eight sprite slots free. Each painting holds up to 64 frames. Click the name above the controls to rename a drawing. Scripted scenes take their titles from SPL. The arrows beside the thumbnails browse four pictures at a time.

Select a cut or wipe-in to see the scene name and clip count. **Edit Scene** changes every linked appearance. **Make Independent** gives this clip its own drawing, frames and palette. For example, place the same painting twice, make the second appearance independent and change the sky to dusk. The first appearance keeps its daylight colours.

**Mangle** changes just the selected appearance. With playback stopped, compare **Before** and **After** in the mix. **Try Another** discards the draft. **Apply** keeps the change. During playback, each choice takes effect immediately. Try **Backspin** on a second clip of the same scene. Its first beat plays backward at double speed, mirrored. Set **Speed** to 100% and **16ths** to 3. Count four pulses. Where do the jumps line up with a pulse again? **Bypass** shows the original and **Restore** brings back your changes. Combine speed, offset, repeat, reverse, hold, mirror, crop and colour cycling in [SPL](../ui/spl/README.md#change-one-video-clip).

**Each Pass** changes the loop as it plays. In **Mangle**, pick **Bounce** to play a beat forward and back. Add **Advance** to move the starting point one sixteenth each time. Choose **Trade Sides** to reflect a still or animation on alternate passes. Pick any repeat length before or after these changes. **Same Each Pass** switches them off and keeps an explicit repeat.

**Save Variation** makes an editable scene with the clip’s Mangle settings. The current appearance switches to the copy. Its cut or wipe stays put. Click the clip count beside the name to visit any linked appearance by layer and bar. A layer default counts when it supplies an opening picture.

The sequence stores up to 8,000 events across four layers and 1,000 bars. We tested 40 independent scenes placed twice each, reloaded the song and compared the rendered frames in reverse order. A separate test reopens 40 alternating Paint and Motion scenes and compares all 1,200 frames sent to the encoder with the expected images. The last two scenes trade sides halfway through each bar to check that a pass lands on the right frame.

**Layer controls** — Click an eye to show or hide a layer. Select its number to adjust Solo, Opacity and Blend below the timeline. Amber bars indicate the load on each layer when the chip falls behind. Stop playback and choose **Cache Preview** to loop up to four seconds of the clean ruler picture at the project frame rate. The preview is silent and disappears on the next edit.

**Older projects** — Select a generator layer in Sequence and choose **Save as Scene**. Its entrances now use that picture. If the layer starts on screen, a cut at bar one marks its opening. Existing cuts, wipes, words and layer controls stay in place. Rename the scene beside Delete. Use **Scene at Bar** to bring it back on any layer. The clip count lists its appearances. You can dissolve or wipe between generators, titles and drawings.

Changing the layer generator leaves saved pictures alone. Choose **Layer Default** on a clip to follow it again. A saved SPL generator still uses its installed program. Editing that program through the layer’s SPL editor makes a separate copy when the graph changes. Layer effects, position and blend stay with the layer.

## Broadcast Playlist

Use **Sequence** to cut pictures to the bars of a song. For a repeating show, choose **More → Broadcast Playlist**. On the small display choose **Playlist**. Existing Blocks schedules open here automatically in the same browser.

1. Select a tile or press **+**. Under **Scene**, pick a picture from the song or a built-in generator.
2. Add a message, clock or weather display. The temperature is simulated. A crawl runs along the bottom. Choose the music, duration and incoming wipe.
3. Choose how often the entry returns. **Skip** leaves it in the playlist for later. **On Air** starts the rotation. Open Sequence while broadcasting to see what's next. **Off Air** returns to your song.

A playlist keeps its own copy of a scene. If you change your painting, select it again to refresh the copy. A Motion or 3D scene keeps the drawing instructions, backdrop and sprite images it used. A saved SPL generator keeps its pixel program. Two entries can use different versions of the same picture during a wipe.

The playlist lives in this browser, separately from the song disk. Large animations can fill browser storage. If the display says **Unsaved Playlist**, the previous saved version remains on disk. Remove a large entry or choose a built-in generator until the warning clears.

**Still to observe** — Can a first-time player put a painted title over a moving scene and shorten it without coaching?

## Teaching tools beside the music

- [x] **Keyboard.** Open a chord and change its inversion. Read the pitches from low to high. The first note is the bass. Find the root by its hollow square and amber edge. Other pitches have a solid dot and blue edge. A lit key with a white line means the selected track is holding that pitch. The sustain pedal keeps it lit until release. On the small screen, Chords lists the voicing and the Keys pads light as you play.
- [x] **Circle of fifths.** Open **Chords → Fifths** in RIVER. D Dorian uses the same notes as C major and A minor. Find that pair at the top. Move one sector clockwise to G major and E minor. F becomes F sharp. The other six notes stay put. Select a chord to underline its root. On the large display the comparison names any chord tones outside the new scale. Drag around the wheel or use the neighbouring key buttons. Tap the centre to return home. The song changes only when you edit it with the usual controls. For scales without an exact major signature, **Ref** identifies the comparison key.
- [x] **Notation.** On the large display, open Counterpoint, choose **Fourth Species** and press **Hear**. Which voice moves when the tension lets go? Choose **Show** and drag across the two staves. At step 33 the cello moves to G while the oboe holds C across the bar. Follow the curved tie back to the start of that note. At step 37 the oboe falls to B. The fourth becomes a third. Watch the amber keys and the selection on the roll. After **Check**, choose a mark and press **Find** to read that spot in your line. **Lanes** returns to velocity and automation. **Staff** brings the score back.

The score reads the course’s four bars in concert pitch. Both parts use treble clef in this register. The course spells altered pitches with sharps. A natural cancels a sharp in the same bar. The small display keeps its full-width piano roll.

Keep each view optional. Ask one question the player can answer by listening, then let the display explain what they heard.

## Loss Studio

An experiment with what survives repeated copying. The reference points are GRM and Alvin Lucier’s *I Am Sitting in a Room*. Begin with the player's own recorded sound. Let them hear the original, one pass and the accumulated copies at matched levels.

### Try a parallel capture

Open **Looper → Loss Studio**. Each column shares a recording with the same numbered loop in Looper. On the small display, pick a number and scroll down to the sends.

1. Raise one track in two columns. Add a second track to just one of them. The source changes from **External** to **Tracks**. Bringing the sends back to zero gives silence. Only **External** uses the microphone or line input.
2. Select **Input** and **Solo** on one column. Listen to the blend, then turn both off. A send takes the stereo signal after the track fader and before groups. Each loop returns directly to the master. A return never feeds another recording.
3. While the song plays, set both columns to **Bar**. Choose a beat in one and a bar in the other. Press each red record button before the next bar line. Both start there. The short recording repeats four times while the long one fills. **Beat** starts on the next beat instead.
4. Switch **Solo** between the loops. **Bypass** silences a return while its clock continues. **Input** listens to the live blend in place of the recording. Use **Dub** to layer a new pass. Return to **Looper** for **Keep**, which writes the recording to the selected audio track.

**Stop All** stops the track loops together. It cancels armed and unfinished captures, keeps completed recordings and copies, and turns off Input and Solo. External loops and the song continue. Use the individual Stop button for a stop on the grid.

The four returns meet before the master. A 5 Hz filter removes DC and a shared gain curve eases peaks above 90% toward full scale. This affects what you hear. Copies and printed takes keep their original samples.

The available lengths run from a sixteenth to four bars, within the shared 30-second recording buffer. Stopping the transport during an unfinished internal capture discards the partial take. The track sends and routing switches live in the song.

### How much of a sound survives ten copies?

Record a short sound with a sharp attack. A door latch, a pencil tap or a spoken consonant works well. If you recorded through **External**, switch the finished loop to **Tracks**. Turn **Input** off and **Solo** on.

1. For **Machine**, choose **Digital**. Set **12 kHz**, **12 bit**, **Linear** and **Recopy**. Watch the pass count. Each completed pass feeds the next. Changes to the converter take effect at the start of the next sweep.
2. At ten passes choose **Freeze**. The last complete copy keeps playing. Compare **Original**, **First** and **Latest**. Where did the sharp edge of the sound go?
3. Choose **Match 1** and **Match now** to compare the first and latest copies at approximately the original RMS level. The listening gain stops at four times the signal or full peak level, whichever comes first. It never goes into the copy.
4. Choose **Reset**, **Hold** and **Once**. Listen to how the steps between samples sound. Hold repeats each sample until the next. Linear joins the samples with a slope. A second trip through the same quantizer can leave already rounded values unchanged.
5. For a control, choose **Native**, **16 bit**, **Reset** and **Recopy**. This setting copies every stored sample exactly. The counter advances even when the sound stays the same.

**Reset** discards the working copies and leaves the recording in place. **Once** makes the first generation and waits. Overdubbing, undoing a layer or changing the loop length starts a fresh experiment. **Clear** removes the recording.

**Save the experiment.** Choose **Freeze** to hold a particular generation, then save the song. Reopen it and switch between **Original**, **First** and **Latest**. The song holds these recordings, the count, the machine settings and the LFO phase. Choose **Recopy** to keep going. If you save while it runs, the last completed pass goes on disk. The partly written pass starts over on a loop boundary.

Stellate stores loop takes as stereo audio at 44.1 kHz. A single pass shares one take between First and Latest. Later passes use a second take for Latest. Intermediate generations are discarded. **No Room** means the machine lacks space for a new take. Free space and save again before leaving the song.

**Print a generation.** Select an audio track, then choose **Keep** in Looper. This prints the latest complete pass at its recorded level regardless of which comparison you hear.

### How much of the original do you want?

Use **Song** at the top of Loss Studio or **Song volume** on the phone. Start at 0% to listen to the loop returns alone. Bring up the song until you hear the original attack against the softened tape. Raising this control leaves Solo. The recording sends stay at their set levels. Use the return below a particular deck to adjust that loop on its own.

### Can you hear the same flaw twice?

Use a short recording with a steady sound. A fan or running water makes a good test. In **Loss Studio**, choose **Tracks** for the finished loop. Turn off **Input**, turn on **Solo** and choose **Tape** under **Machine**.

1. Open **Deck**. On the small display, scroll below **Machine**. Set **Hiss**, **Wow** and **Flutter** to Off and **Dropouts** to 50%. Choose **Once**. If the loop already has copies, press **Reset**. Listen for a brief dip and watch the loop position.
2. Select **Recopy**. Damage follows the same stretch of tape each time. Raise **Hiss** to 25%. The noise changes on every pass. **Wow** bends the pitch slowly and **Flutter** adds faster movement. Both channels share the same transport.
3. Choose **Freeze**. Compare **Match 1** with **Match now**. Which details survived? Try **Ferric** at **3.75 ips** and then **Metal** at **15 ips**. Press **Reset** between trials to start with the same recording. **Copy ips** changes the amount of detail the head can pick up. **Playback** sets the speed you hear. At 50% the loop takes twice as long and sounds an octave lower.
4. Keep the same **Deck seed** to repeat the experiment. A different seed moves the damaged spots and changes the pattern of drift and hiss. Copy settings take effect at the next full pass. Playback changes immediately. **Sends** returns to routing.

These are models for listening experiments. The names describe broad differences in noise, headroom and high-frequency loss. The percentages are relative controls. **Saturation** softens peaks. **Bias** changes the balance of compression and high-frequency loss. **Head wear** widens the effective gap, softening detail over successive passes.

### Which sounds does the room keep?

Record a short stretch of your own speech. Try a whispered word with a sharp consonant and a long vowel. What remains after six trips across the room?

1. Choose **Room** under **Machine**. Open **Space** on the large display or scroll to the dimensions on the small one. Choose **Length** under **Listen Along**. Set **Length** to **2.5 m**, **Reflections** to **60%** and **Damping** to **Hard**.
2. Choose **Recopy**. At pass six choose **Freeze**. Compare **Match 1** and **Match now**. Notice which parts of the voice still come through.
3. Double the length to **5 m**. Choose **Reset** and then **Recopy** to start again with the same recording. The return time doubles from 14.6 to 29.2 milliseconds. The first resonance falls from 68.6 to 34.3 Hz. You may hear its higher multiples more clearly.
4. Click or tap any frequency to hear the corresponding pair of surfaces on the next pass. Choose it again to hear all three pairs. Try a softer surface with **Damping**. Choose **Sends** to return to routing.
5. To compare machines, send one track to three loops. Give each the same length and arm them before the same bar. Choose **Digital**, **Tape** and **Room**, then **Recopy**. Use **Solo** to compare them. In Digital, try **12 kHz** and **Linear** to hear the changing detail.

The model assumes sound travels 343 metres per second. Each pair of surfaces contributes three round trips. The display gives the first resonance for each dimension. Which frequencies stand out depends on the recording and loop length. The model leaves out angled reflections and furniture. Reflections that arrive after the loop ends wrap to its start.

### What repeats on a worn disc?

1. Record four bars with a clear sound followed by silence. Choose **Disc**, open **Stylus** and set **Crackle** and **Off centre** to **Off**. On the small display, scroll below **Machine**.
2. Set **Speed** to **45 rpm** and **Scratch** to **30%**. Choose **Recopy**. Watch the amber mark pass under the stylus. You hear a click every 1.333 seconds until the loop wraps. At **33 1/3** the gap stretches to 1.8 seconds. The song stays at the same tempo.
3. Turn **Scratch** off, raise **Crackle**, then **Reset**. Do the clicks return in the same places? A scratch stays put. Crackle changes with every copy.
4. Turn both off. Set **Pre-echo** to **100%**, choose **Once**, then **Reset**. Listen just before the loud sound. One turn ahead on the disc, the neighbouring groove leaves a faint impression. At the top setting you hear a fifth of that signal. Try **Off centre** on a sustained sound to hear the pitch sway.

The spindle starts in the same position on each pass. The scratch sits a quarter turn from the start. A short loop may end before it reaches the stylus. **Colour** on the LFO increases groove wear.

### What can a beam of light hear?

Choose a stereo recording with a sharp attack on one side. Select **Film**, open **Gate**, and turn **Weave**, **Dust**, **Grain** and **Contrast** off.

1. Set **Slit** to **Point**. Choose **Once** and **Reset**. Compare **Original** and **First**. Widen the slit to **160 us** and reset again. The reader now averages 160 microseconds of sound at once. Which edge of the attack changed?
2. Try **Weave** at **100%**. The strip shifts sideways and some sound reaches the other channel. **Film speed** sets how often the strip moves through the gate. The chip fits a whole number of film frames into the recording.
3. Turn **Weave** off and **Dust** up. Set **Recopy**. Dust obscures the same parts of the print each time. **Grain** changes from print to print. Try the LFO on **Colour** to vary how hard the print compresses loud peaks.

The moving strip is a diagram of the reader. Its frame counter follows the loop position. Film and disc are simplified models for listening experiments. Both use [editable SPL panels](../ui/spl/README.md#loss-studio) and [the surface models](../src/stellate88/SurfaceCopy.h).

### What happens on the fourth pass?

1. Record four beats into Loop 1. Choose **Digital**, the native rate and **16 bit**. Leave **Copy** on **Freeze**.
2. Open **LFO** on that loop. Choose **Feedback**, **40%** and **3 beats**. Watch the dot. At the start of each pass, it has moved another third of the way around its cycle.
3. Choose **Recopy**. Listen for the softest part of each new pass. On the fourth pass, the clock returns to its first starting point. The changes from the first three passes remain in the recording you hear.
4. **Freeze** holds the sound while the clock keeps running. Compare **First** and **Latest**. **Restart clock** returns the LFO to the chosen phase and keeps the copies. **Reset** takes you back to the original.

Each loop has its own clock. Beats follow tempo changes. Hertz holds a constant rate while the loop plays. **Head** moves the read position. **Drift** records a slight pitch wobble into each new copy. **Playback** bends the speed of the loop you hear, even on **Freeze**. Try **Square** at **40%** for alternating speeds of 80% and 120% of the running rate. **Filter** softens high frequencies. **Colour** changes a different quality on each machine. Try digital grit, tape saturation, softer reflections, film contrast or groove wear. Recorded modulation fades at the splice. Live playback bends carry across it. The first pass has its own memory so you can change machines and still hear exactly what happened on that pass.

### Put the experiment in a film

Choose **Latest** and play the loop. Use **Freeze** for a fixed sound or **Recopy** to let it change through the film. A loop left on **Stop** stays silent. Choose **Video → Setup → Render Karaoke**. The film starts at the beginning of the song with the last completed pass and the saved clock phase. The renderer has its own copy of the recording. Making the film leaves the live generation count alone.

The [render test](../tests/ui/render.js) compares four seconds of stereo audio at the encoder input against a soloed room loop played live through a scene launch. It checks two exports at 30 fps and one at 25 fps. The samples match before compression. The WebM file uses lossy audio.

### Implementation

- [x] **Routing.** Four independent post-fader stereo blends with input monitoring, solo, bypass and a return level. Verify two levels from one track, a two-track blend and a silent fourth bus with external input present.
- [x] **Capture.** Quantize the start to a beat or bar. Set a length and begin playback at its end, even within one audio block. Check an interrupted take and a change of source. See [the clock test](../tests/s88loss.cpp) and [browser engine tests](../tests/ui/looper.js).
- [x] **Clock.** Record on the next beat or bar. Choose a loop length in beats, bars or subdivisions. Offer capture once, overdub, recopy each pass, freeze, clear and print to an audio clip. Show playhead and generation count. Preserve phase across tempo changes and scene launches. Compare real-time and offline renders at loop boundaries.
- [x] **Digital memory.** [The chip](../src/stellate88/LossMemory.h) averages each sampling interval, quantizes it to a signed word and reconstructs by linear interpolation or hold. The [native test](../tests/s88loss.cpp) compares 100 exact passes with the original and a tenth generation at two block sizes, including a tempo change. The [SPL panel](../ui/spl/loss/digital.spl) supplies both displays.
- [x] **Tape.** The [SPL deck](../ui/spl/loss/tape.spl) controls [the tape model](../src/stellate88/TapeCopy.h). Verify seeded repeatability across block sizes, fixed damage, independent noise on each pass and the response of every control in the [native tests](../tests/s88loss.cpp).
- [x] **Room.** Recopy through a [rectangular room](../src/stellate88/RoomCopy.h) with [SPL controls](../ui/spl/loss/room.spl). Test the impulse timing, resonance change, wrap across the splice and peak level over 100 passes.
- [x] **Other media.** Check optical slit integration, weave, dust and grain. Measure disc speed, pre-echo, scratch timing and pitch drift. Test both Colour targets across block sizes.
- [x] **Control.** Define machine panels, parameter ranges and modulation targets in SPL. Run the copying paths on virtual chips. Connect tempo-synced or free-running LFOs to feedback, head position, speed, filtering and media traits. Smooth changes, keep loop boundaries continuous and make clock reset explicit.
- [x] **Containment.** Stop all routed slots, cancel incomplete captures and keep completed passes. Protect the stereo return against DC, overload and nonfinite inputs. Meter input, recopy and return separately.
- [x] **Recall.** Save the original, first and latest passes, generation count, machine settings and clock phase. Check the song file with remapped take IDs and save again after resuming.
- [x] **Playback and export.** Check 256 modulated tape passes with two block sizes, overdub Undo and Redo, a live scene launch and repeated room loop renders at both frame rates.
