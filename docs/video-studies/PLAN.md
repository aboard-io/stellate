# Play the picture

Start with a song. Press **Make video**. The first pass gives each musical scene a shot, repeats it when the scene returns, and makes cuts at section boundaries. Play immediately. Drag a different picture onto the chorus, tap the bass to drive it, and export. Opening a lab is optional.

## Two studies made on the current machine

Run either SPL file in the Studio from an empty song. The picture travels with the score through the VSE-88. Both use the existing generators and wipes. They are the starting points for the two labs.

| Score | What to watch | First edit to try |
| --- | --- | --- |
| [Afterimage](afterimage.spl) · 80 BPM · 12 bars | At 12 seconds a slipping bell figure brings stars through an iris over the pad. At 24 seconds the opening returns. | Replace the stars with scratched leader. Make a different print of the last four bars while leaving the opening alone. |
| [Return Path](return-path.spl) · 120 BPM · 10 bars | The grid acquires a spinning cube at 4 seconds. At 12 the rhythm drops out. Noise takes over until the grid returns at 16. | Send the cube through the Tape Table. Drag the second playback head until an echo of the cube falls on the snare. |

Writing these showed three problems. Repeating a musical scene with `again` left me writing fresh cues by absolute bar. Choosing a source meant counting tracks from one and layers from zero. And a block wipe over noise still needed separate commands to remove the cube and clear the noise.

## 1 · Give a picture the same life as a musical pattern

The [Studio strip](../../ui/kit/video.js) already has thumbnails, bar lengths, seam previews and undo. Its project lives in browser storage. The [DAW](../../ui/daw-rows.js) also caches a project locally. The [scripted layers](../../ui/os/app/video.js) live in the song and drive the [film renderer](../../ui/os/app/render.js). Keep both drawing engines. Give them one arrangement and clock.

- Put a picture cell next to the music cells of each scene. Use the same select, audition, repeat, drag, copy, mute, undo and make-independent actions. Put the thumbnail inside the cell and the transition on the seam. A section sets the duration. A free-running loop can cross the seam.
- Store a reference on the scene. Reusing the scene shares edits. **This time only** gives that section an override. Keep the incoming transition on the occurrence so the same chorus can enter by two different routes.
- Offer **Bring in this browser's video** with a preview and leave the old project intact. Keep old scripted songs playing unchanged. Save source recipes and stable media IDs with the song, bundle needed media on export, and flag missing assets before rendering.
- First proof: move the middle section of either study, repeat it, change one occurrence, undo, save and reopen in a fresh browser. Compare preview and exported frames on both sides of every cut. Walk the same path on a phone.

## 2 · Play a feed

A **feed** is a source you can play, like a patch. A **clip** is what you played over a span of time. A **take** freezes that performance into frames. A lab offers **Play live**, **Keep clip** and **Print take**. A live feed stays editable. A printed take can go back into any lab.

Start with **Follow track**. Hover over named tracks to audition their notes against the picture. Offer **Play my own** to draw notes in the existing editor or record pads. Give every feed a useful default and expose the mappings for editing.

| Gesture | Projector | Tape Table | Solid |
| --- | --- | --- | --- |
| Note on | Open shutter | Select a playback head | Launch a shape |
| Pitch | Choose strip or frame | Pick a marked point | Set orbit height |
| Velocity | Exposure | Head mix | Glow envelope |
| Length | Hold exposure | Keep the head open | Sustain, then decay |
| Chord | Superimpose strips | Mix several taps | Spawn a constellation |

Make restart, continue and one-shot explicit. Bound simultaneous voices. Route a feed to several destinations without advancing it twice. Allow feedback through a deliberate frame delay. Seed random events, record gestures against song time and checkpoint state for seeking. Keep processing frames off the audio thread.

## 3 · Videotape Lab on Claude's 3D Tape Table

Build here first. The live work in `claude/tape-table-970811` has a WebGL room in `ui/tape-room.js`, geometry in `ui/os/core/tape-path.js` and a reel in `src/stellate88/TapeTable.*`. Its working files have moved between Table and Warren. Reconcile the current branch before integration. Preserve the moving 3D room, the four heads and the visible ribbon.

**First minute.** Drop Return Path onto the reel. Two small CRTs show two playback heads. Move one head a beat downstream. Swing the magnet close for one pass and lift it away. Watch the same wound travel through the two pictures. Hold wear, mix the two monitors and keep four bars as a clip.

- Store the video take separately. Index frames and scan lines by position along the same reel. Expose bounded snapshots of head position, motion and local damage from the engine. The room, audio and picture all follow the same transport. Keep a clean soundtrack option.
- Map oxide loss to missing detail, magnet exposure to local signal loss, dirt to short streaks, and unstable speed to horizontal displacement and loss of lock. Use these as playable approximations. Make persistent damage recur at its physical location. Keep fresh receiver noise separate.
- Preserve **Hold** (keep moving without new wear), **Start again** (restore the clean take) and **Erase** (remove the recording, keep the wear). Make a dub by routing playback into a record head. Save each chosen print independently.
- **Fix clearance before adding objects.** The magnet is positioned from path distance and a swing offset. Check its full swept body against trunks and posts, including after a path edit. Slide to the nearest legal position or limit the arc. Feed the constrained motion back to the wear calculation. Test dragging a tree into a swinging magnet too.
- **Give the tape slack.** Start with a spring tensioner and a short span between two rollers. A felt shoe brakes it, an eccentric rubber wheel surges, a knotted splice thumps, and a sticking guide gathers a fold before releasing it. Track length entering and leaving the span. Let the fold spend stored length as it straightens. Keep bar lock by recovering the lost time gradually.
- **Roll a glass marble.** Flick it across the table. It glances off posts, nudges the tensioner, briefly pinches the tape and rolls away. Its speed sets the impact. Record the throw and run collisions at fixed time steps so the same jog returns on export. Add cork for soft drag, ceramic for a slick guide and pumice for permanent abrasion.
- **Room expansion.** Add a camera aimed at the monitor, a second deck, a keyer and a vision mixer. Patch delayed feedback with a bounded gain and a clear button. Borrow the San Francisco Tape Music Center's shared performance spirit. This is an imagined video room.

Proof: scar a single stretch, move both heads, seek backwards, reload and render. The scar should arrive at each head in order, at the correct delay, without drifting over ten laps. The same throw must produce the same visible fold and audible jog.

## 4 · Film Lab

A light table, two strips, a grease pencil and an optical printer. Start with clear and black leader. Scratch through black emulsion, punch holes, paint a few frames and drag the second strip half a frame out of register. Contact-print to a third strip. Let the user touch a frame to see the layers that exposed it.

Damage stays on its source frame. Gate weave belongs to the projector. Exposure and mattes belong to the print. Thread loops of 15 and 16 frames to make a slowly changing pattern. A drawn strip can also drive pitch and filtering. First test the closing print of Afterimage. Reopening the clip should recover both strips and the performance.

## 5 · Glitch Lab and retro 3D

Give each glitch a processed picture and a moving black-and-white mask. Drop it on a clip for damage or on a seam to reveal the incoming shot. Start with torn rows, frozen blocks and a motion smear that carries the outgoing silhouette into the next picture. One beat should start entirely on A and finish entirely on B. Make reverse scrubbing repeatable. Keep the existing limits on flashes.

The [mesh renderer](../../ui/video-engine.js) sorts faces by average depth and draws all wire edges. Add depth-tested hidden lines, near-plane clipping and an X-ray switch. Start with one hero object under a moving light. Offer four-tone shading, ordered dithering, chrome bands, phosphor trails and beat-synced turntables. Keep the low-resolution stage and [GPU effects](../../ui/video-gpu.js). Test an intersecting pair of rings, a close fly-through and the same frame on the fallback renderer.

Then add a scan processor that lifts lines by brightness, an XY scope with persistence, a colorizer keyed by luminance, slit-scan time displacement, video echo with rotation per repeat, and a matte made from the silhouette of a spinning solid. Each should accept a clip or live feed and offer one immediately playable control.

## 6 · Instruments that can conduct a film

- **Buchla 100.** Start a dedicated rack with 112 touch plates, 140 clock, 123 eight-stage sequencer, 158 oscillators, 130 envelopes, 110 gates and 106 mixer. Add 165 random voltages and the 146 for a second sequence. Patch one row to pitch, another to camera position and a third to the clock. Try five stages against thirteen. Keep signal and stackable control connections distinct. Audit the existing West 200 code by behavior. Use the [Blender parts pipeline](../../tools/blender/parts.py) for new plates, caps, sockets and a wooden cabinet. Verify the patch plays and recalls before dressing the whole cabinet.
- **BBC Radiophonic Workshop.** Begin with a brief, such as “a lift arriving on the moon.” Record a spoon, isolate the attack, reverse the tail, tune copies on three decks and perform a fader mix to picture. Save the cue and the working reels.
- **Chord harp.** Hold a chord and brush a strip. Each string opens a different slit of picture. Save the strum as editable notes.
- **Optical instruments.** Follow the graphical soundtrack, Oramics, ANS and UPIC thread with one drawing surface. Read the marks as envelopes, frequency bands or paths through a scene.
- **Rhythmicon and Telharmonium studies.** Let one key add a harmonic, a related pulse and a rotating disc. Build the sound up with partials while watching the ratios turn.

## Reference bench

The [Series 100 article and module list](https://120years.net/buchla-synthesisersdonald-buchlausa1963/) informed the touch and sequencer patch. The [museum history of the Radiophonic Workshop](https://blog.scienceandmediamuseum.org.uk/birth-of-radiophonic-workshop/) informed the tape brief. The [Rutt/Etra description](https://vasulka.org/archive/Artists2/Etra%2CBill/general.pdf) informed scan deformation. The [Smithsonian entry on Takeshi Murata’s Monster Movie](https://americanart.si.edu/artwork/monster-movie-86385) informed the motion smear. The proposed wipe simulates the look without damaging the source file.
