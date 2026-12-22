# The SAMPLE page

<!-- reference -->

The library holds instruments, sorted into categories. An instrument may be one sample or several, each covering a range of keys (a zone).,A sample is played by a SAMPLE operator. USE puts the chosen instrument on the selected operator of the track's sound, or on the selected pad of a drum track.,Your own samples go in the USER category: the ones you import and the pieces you keep from the tape.

## Put a sampled instrument on a track

To do this:

1. Select the track, and on SOUND the operator to play it.
2. On SAMPLE, choose a category and click instruments to hear them.
3. Click USE. The operator becomes a SAMPLE playing that instrument.

## Chop a loop onto the keys

To do this:

1. Choose the loop in the list.
2. Set CHOP BY, for example GRID 1/8, and click CHOP.
3. Click TO KEYS. Each key from C4 up plays the next slice.

## Make a drum kit from a break

To do this:

1. Choose the break and set CHOP BY to TRANSIENTS.
2. Click CHOP, then TO PADS.
3. The slices are now the track's kit, one a pad.

## Keep something you just played

To do this:

1. Look at the TAPE strip at the bottom: it holds the last thirty seconds.
2. Drag across the piece you want.
3. It is now a sample in the USER category.

## Bring in your own sounds

To do this:

1. Click IMPORT and choose WAV files, an SFZ or a SoundFont, or drop them on the machine.
2. Find them in the USER category.

## Areas and controls

### THE TOP ROW

the top of the page.

The search box finds instruments by name across every category; the small button beside it clears the search. At the right, IMPORT brings in WAV files (several named by note make one instrument), an SFZ or a SoundFont; you can also drop them on the machine. RESAMPLE records two bars of the whole mix into a new sample, from the next bar.

See also: [`sample.search`](cmd-sample.md#sample-search), [`sample.clearSearch`](cmd-sample.md#sample-clearsearch), [`sample.import`](cmd-sample.md#sample-import), [`sample.resample`](cmd-sample.md#sample-resample).

### THE CATEGORIES

the narrow column at the left.

The library's categories, each with how many instruments it holds. Click one to list its instruments. Choosing a category clears the search.

See also: [`sample.cat`](cmd-sample.md#sample-cat).

### THE LIST

the column beside the categories.

The instruments of the category, or those the search found, with their zones and key range. Click one to hear it: the zone nearest middle C, or the note you played last. The up and down arrow keys walk the list and play each one. Double-click an instrument to USE it.

See also: [`sample.audition`](cmd-sample.md#sample-audition), [`sample.next`](cmd-sample.md#sample-next), [`sample.prev`](cmd-sample.md#sample-prev).

### THE WAVEFORM

the large picture at the right.

The chosen instrument's wave, with its name, root note, rate and length. Amber lines mark slices; a white line shows where a playing voice reads it. Click it to listen. Under it, USE puts the instrument on the selected operator (or pad), and PLAY does the same and plays a note. On a SAMPLE operator, ROOT is the key that plays it at its own pitch.

See also: [`sample.use`](cmd-sample.md#sample-use), [`sample.play`](cmd-sample.md#sample-play).

### CHOP

the row under USE and PLAY.

CHOP BY chooses how to cut the sample: where each hit starts, every beat, eighth or sixteenth at the song's tempo, or into 4 to 32 equal parts. CHOP cuts it. TO KEYS (on a pitched track) puts the slices on the selected operator, one a key from C4 up. TO PADS makes the slices the track's kit, one a pad. Below, ON THIS TRACK lists the samples the track plays now.

See also: [`sample.chopBy`](cmd-sample.md#sample-chopby), [`sample.chop`](cmd-sample.md#sample-chop), [`sample.toKeys`](cmd-sample.md#sample-tokeys), [`sample.toKit`](cmd-sample.md#sample-tokit).

### VINTAGE

the rows under CHOP (LO-RES: the VINTAGE view).

How a SAMPLE operator plays its sample, as older machines did. INTERP reads between frames: NONE holds each (hard aliasing), LINEAR, CUBIC (the default), GAUSS (a soft bell). CODEC stores it coded: BLOCK 4, ADPCM 4, MU-LAW 8, LINEAR 8. XFADE fades the loop's end into its start. ERA sets these with BITS and RATE at once. IMPORT ERA: the era your own samples take on USE.

See also: [`sample.era`](cmd-sample.md#sample-era), [`sample.interp`](cmd-sample.md#sample-interp), [`sample.codec`](cmd-sample.md#sample-codec), [`sample.importEra`](cmd-sample.md#sample-importera).

### THE LOOP FINDER

under VINTAGE.

FIND LOOP looks for loop points at upward zero crossings near the loop's start and end, where the wave around them matches, and puts the best on your own sample. NEXT tries the next. The waveform shades the loop, the crossfade in amber, and ticks the points found. Library samples keep their loops.

See also: [`sample.loopFind`](cmd-sample.md#sample-loopfind), [`sample.loopNext`](cmd-sample.md#sample-loopnext).

### TAPE

the strip at the bottom right.

The machine always keeps the last thirty seconds of the mix. Drag across a piece of it to keep that piece as a sample in the USER category.

See also: [`tape.grab`](cmd-loop.md#tape-grab).
