# STELLATE 88: the ten-minute demo

One pass through the machine, in the order that shows it best. Every click and every console line is given. The times
are a guide. Run it at 1280x800 or larger, in a fresh tab, with the sound on. Open `ui/machine.html?boot=off` to skip the
start-up screen, or let it run and click once to start.

`` ` `` opens the console. ESC closes it: with the console's line focused, `` ` `` types a backquote.

## 1. RIVER (0:00 to 1:30)

1. FILES, then DISK BOX, then the RIVER disk under DEMOS. Eight tracks load: DRUMS, BASS, KEYS, PAD, TEXTURE, LEAD,
   SINGER and CHOIR.
2. PLAY. Let it run through the intro. The meters at the top right and on MIX move.
3. NOTES: the piano roll for the selected track. Click LEAD in the track list to show the hook.
4. MIX: eight strips, the sends, the master. Leave it playing.

## 2. SOUND (1:30 to 3:30)

1. SOUND, with KEYS selected. The card for each operator shows its kind, its envelope and its settings.
2. Click an operator's kind. The pop-up lists every kind: the old ones and the eight new ones (PHYS, ADD, SPECTRA,
   VECTOR, LA, SHAPER, FORMANT and CHAOS). Pick SHAPER, then PHYS, and play a few keys on the keyboard at the bottom.
3. PRESET, then PAD under CATEGORIES, then VECTOR PAD. (A preset is two clicks now: the category, then the sound.)
4. The CHOR field on the card is the operator's chorus. Drag it up a little and play a chord.
5. Stop with the square button next to SCENE.

## 3. THE STUDIOS and the racks (3:30 to 5:00)

1. DESIGN, then THE STUDIOS. Each studio is a period workshop: THE TAPE STUDIO, THE OSCILLATOR STUDIO, THE GRANULAR
   OSCILLATOR and the rest.
2. Open THE TAPE STUDIO, then TAPE LOOP. Show the BOARD view, then the RACK view: the same patch as a row of modules.
3. `` ` `` and type:

        rack east

   DESIGN builds EAST, a whole voice, as a rack of modules patched with cords. The console lists the cords as they go
   in, and the voice is printed into operator A. Play a few keys, then ESC.

## 4. The console teaches (5:00 to 7:30)

1. `` ` `` and type:

        lesson fugue

   The lesson says its first step and plays it. Type `next` (or the step's link number, `1`) to go on, `back` to take
   a step back. Two or three steps are enough.
2. Then:

        course counterpoint

   The lesson is left (one at a time: a course opened stops a lesson, a lesson opened stops a course) and the course
   card opens at 1 OF 9, above the console, which stays readable. HEAR plays the example on the transport: LOOP lights
   and the cursor runs on NOTES, once round. WRITE, then put a wrong line on NOTES (two voices a fifth apart, moving in
   parallel). CHECK. The marks show on NOTES under the faults. `next` and `back` at the console move the course on and
   back too. Opening another song (a disk, `open run`) leaves the course, its place kept.
3. Show the finished piece:

        open fugue

   FUGUE FOR THREE loads. Type `1` (RUN) and it plays.

## 5. VID (7:30 to 9:00)

1. FILES, then NEW RIVER. PLAY. VID shows a channel playing the song's picture.
2. Stop. FILES, then KARAOKE AT THE MALL. PLAY, then VID, then KARAOKE: the words go by under the picture, a word at a
   time.
3. RENDER KARAOKE starts a render of the song to a file. Show it running for a few seconds, then STOP THE RENDER.

## 6. LO-RES (9:00 to 10:00)

1. Open `ui/machine.html` on a phone, or at 390x844 in the browser's device view. The same machine, on a portrait screen.
2. PLAY, then SOUND (the kinds are the same, on a sheet), then MORE, then STUDIOS and COURSES.
3. End on MIX with the song playing.

## What to avoid

- **Preset names.** Two presets in the PAD and POLY lists carry names that are due to be renamed. Pick VECTOR PAD.
