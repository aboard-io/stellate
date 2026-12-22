# The SAMPLE page

<!-- reference -->

SAMPLE is the page of the sound library: recorded instruments, drums and sounds of your own. You search it, listen, put a sound on a track, cut a loop into slices, and import or record new samples.

A sample is a short recording that a track plays as notes. An instrument can hold several recordings, called zones, for different keys and strengths. The program plays the zone nearest to each note.

The page reads from left to right: the categories, the instruments in the category, and the chosen instrument with its waveform. Under the waveform are the controls that use it, chop it and change how it is read.

A sample is played by a SAMPLE operator. USE makes the selected operator on SOUND into one, or the selected pad of a DRUMS track. After that the envelope, the filter and the rest of SOUND apply to it.

The computer always keeps the last thirty seconds of the mix. The strip at the foot turns any part of them into a sample.

## Putting an instrument on a track

To play a recorded instrument from the keys:

1. Click the track, open SOUND and select the operator that is to play it.
2. Open SAMPLE, click a category and click an instrument to hear it.
3. Press the down arrow to hear the next one.
4. Click USE.
   The operator becomes a SAMPLE and the track plays the instrument.

## Playing a loop from the keys

To cut a loop and play its pieces:

1. Click a loop in the list.
2. Set CHOP BY to GRID 1/8 and click CHOP.
   Amber lines mark the slices.
3. Click TO KEYS.
   Each key from C4 up plays the next slice.
4. Write the slices in a new order on NOTES.

## Making a drum kit from a break

To put each hit of a drum loop on a pad:

1. Click a DRUMS track, then the loop in the list.
2. Set CHOP BY to TRANSIENTS and click CHOP.
   There is a line at each hit.
3. Click TO PADS.
   The first eight slices are now the kit of the track.
4. Open NOTES and write a beat with them.

## Keeping something you played

To turn the last thirty seconds into a sample:

1. Press STOP after you play something you like.
2. Drag across that part of the TAPE strip.
3. Click USER in the categories.
   The sample is there, ready to use.

## Bringing in your own sounds

To import a file:

1. Click IMPORT and choose WAV files, an SFZ or a SoundFont.
   You can also drop them on the window.
2. Name several WAV files by their notes, such as Horn C3, to make one instrument of them.
3. Click USER in the categories to find it.

## Making a sample hold

To let your own sample sound as long as the key is down:

1. Click the sample under USER.
2. Click FIND LOOP.
   The waveform shades the part that repeats.
3. Hold a key.
   If you hear a click at each turn, click NEXT for another pair of points.
4. Raise XFADE to about 50 ms to smooth the turn.

## Making a sample sound old

To play a clean sample as an early sampler did:

1. Click USE to put the sample on an operator.
2. Click MORE and choose an ERA.
   INTERP, CODEC, BITS and RATE change together.
3. Play low notes.
   The rough edge is strongest where the sample is slowed down.
4. Choose CLEAN to go back.

## The parts of the page

### The top row

Place: the top of the page.

The search box finds instruments by name in every category, and the button beside it clears the search. RESAMPLE TO CUBE records the sound of the track, makes a wave cube from it, and adds a track that plays the cube. In a song with every track in use, the cube takes the place of the sound that it was made from. AUDIO puts it on an audio track as a clip. IMPORT reads WAV files, an SFZ or a SoundFont. RESAMPLE records two bars of the mix from the next bar.

Commands: [`sample.search`](cmd-sample.md#sample-search), [`sample.clearSearch`](cmd-sample.md#sample-clearsearch), [`sample.import`](cmd-sample.md#sample-import), [`sample.resample`](cmd-sample.md#sample-resample).

### The categories

Place: the narrow column at the left.

DRUM, PERC, KEYS, PIANO, GUITAR, BASS, STRINGS, BRASS, WIND, VOX, SYNTH, FOUND and USER, each with a count of its instruments. USER holds what you imported or recorded. A click lists a category and clears the search.

Commands: [`sample.cat`](cmd-sample.md#sample-cat).

### The list

Place: the column beside the categories.

The instruments of the category, or those that the search found, with their zones and range of keys. Click one to hear it at the note you played last. The up and down arrow keys move through the list and play each one. Double-click to USE it.

Commands: [`sample.audition`](cmd-sample.md#sample-audition), [`sample.next`](cmd-sample.md#sample-next), [`sample.prev`](cmd-sample.md#sample-prev).

### The waveform

Place: the large picture at the right.

The wave of the chosen instrument, with its name, root note, sample rate and length. Click it to hear the sound. Amber lines mark the slices, and a white line shows what is playing. USE puts the instrument on the selected operator or pad. PLAY does the same and plays a note. ROOT is the key that plays it at its own pitch.

Commands: [`sample.use`](cmd-sample.md#sample-use), [`sample.play`](cmd-sample.md#sample-play).

### Chop

Place: the row under USE and PLAY.

CHOP BY sets where to cut: TRANSIENTS (at each hit), GRID 1/4, 1/8 or 1/16 at the tempo of the song, or 4 to 32 equal PARTS. CHOP makes the slices. TO KEYS plays them from the keys, from C4 up, on the selected operator. TO PADS makes them the kit of the track, one on each pad.

Commands: [`sample.chopBy`](cmd-sample.md#sample-chopby), [`sample.chop`](cmd-sample.md#sample-chop), [`sample.toKeys`](cmd-sample.md#sample-tokeys), [`sample.toKit`](cmd-sample.md#sample-tokit).

### The loop finder

Place: beside CHOP.

A sample loops so that it can sound as long as the key is down. FIND LOOP looks for two points where the wave matches, and puts the best pair on your sample. NEXT tries another pair. XFADE blends the end into the start, 0 to 1000 ms, normally 0. The waveform shades the loop. Samples of the library keep their own loops.

Commands: [`sample.loopFind`](cmd-sample.md#sample-loopfind), [`sample.loopNext`](cmd-sample.md#sample-loopnext).

### Vintage

Place: MORE, under CHOP.

These settings read the sample as older samplers did. ERA sets them all, normally CLEAN. INTERP is how the values between two samples are found: NONE is rough, then LINEAR, GAUSS (soft) and CUBIC, the normal one. CODEC stores the sound with loss, normally NONE. IMPORT ERA is the ERA that your own samples get on USE.

Commands: [`sample.era`](cmd-sample.md#sample-era), [`sample.interp`](cmd-sample.md#sample-interp), [`sample.codec`](cmd-sample.md#sample-codec), [`sample.importEra`](cmd-sample.md#sample-importera).

### Tape

Place: TAPE LAST 30 S, the strip at the bottom right.

The last thirty seconds of the mix, always recorded. Drag across a part to keep it as a sample in the USER category.

Commands: [`tape.grab`](cmd-loop.md#tape-grab).

## Related topics

- [Samples](../samples.md)
- [Drum kits](../drum-kits.md)
- [Recording audio](../recording.md)
- [Ageing and loss](../aging.md)
- [The Library](../library.md)
- [The SOUND page](page-sound.md)
- [The AUDIO page](page-audio.md)
- [The CUBE page](page-table.md)
- [Sample commands](cmd-sample.md)
