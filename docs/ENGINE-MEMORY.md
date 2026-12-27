# The engine's memory

The engine starts with 64 MB and grows, 16 MB at a time, only when a song does not fit. It may grow to 256 MB on a desk
and to 128 MB on a phone. What does not fit even then is left out: the page says what, and the song plays on. The code is
`src/stellate88/Heap.h`.

Measured on 26 December 2026 with `S88_ENGINE=<build> node tools/memory_limits.mjs sounds|effects|takes|songs|bands`, at
48 kHz. MB are 1,048,576 bytes. Each number comes from a new engine with a song made for it.

## Is 64 MB enough?

Yes, for everything we ship. None of the 29 songs and none of the 540 genres' bands grows the memory or goes without
anything. Before this work 68 of the bands grew it, one of them to 112 MB.

| | in use | of 64 MB |
| --- | ---: | --- |
| an empty song | 20.6 | |
| the bands, on average | 31.9 | |
| the fullest songs: new-river, band-afrobeat, chant-beat, river | 37.8, 36.7, 36.2, 35.8 | |
| the fullest bands: TAPEMUSIC, SHOW TUNE, QUIET STORM, CITY POP | 45.2, 42.7, 42.4, 41.2 | 11 bands are over 40 |

About 6 MB more is the program's own fixed data. The engine also keeps room free to read the song again when it is edited.
So a song is full at about 52 MB in use, less for a song with many words.

## What one more takes

**Tracks.** A song has at most 32. Each row is one song with that sound on every track, four notes held on each. The voices
a track can sound are made with it, so more notes at once take nothing more.

| Sound | the first, MB | each more, MB | tracks at 64 MB | 96 | 128 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Oscillators | 0.00 | 0.41 | 32 | 32 | 32 |
| Wave cube, the same one | 0.13 | 0.28 | 32 | 32 | 32 |
| Wave cubes, all different | 0.72 | 0.80 | 32 | 32 | 32 |
| FM, four or six operators | 0.42 | 0.47 | 32 | 32 | 32 |
| Strings, modelled | 0.85 | 0.39 | 32 | 32 | 32 |
| Brass, modelled | 0.64 | 0.58 | 32 | 32 | 32 |
| Winds, guitars, struck, modelled | 0.21 | 0.47 | 32 | 32 | 32 |
| Grand piano, modelled | 0.31 | 0.57 | 32 | 32 | 32 |
| Grand piano, sampled | 0.31 | 0.28 | 32 | 32 | 32 |
| Sampled, all different | 0.31 | 1.09 | 32 | 32 | 32 |
| The singer | 5.85 | 0.93 | 32 | 32 | 32 |
| Singers, all different | 3.76 | 1.78 | 32 | 32 | 32 |
| A whole rack | 4.76 | 3.71 | 9 | 19 | 32 |
| A built instrument, up to 32 notes | 7.59 | 3.67 | 8 | 14 | 21 |

**Effects.** How many fit in a song that has nothing else in it. The number is worked out from what 24 of them took. The
processor's time runs out long before the small ones do.

| Effect | each | at 64 MB | 96 | 128 |
| --- | ---: | ---: | ---: | ---: |
| ADVANCE NOTICE | 8.3 MB | 4 | 8 | 12 |
| CONVOLVER, by the length of its hall | 0.1 to 4.3 MB | 8 | 16 | 23 |
| POST OFFICE | 2.5 MB | 13 | 25 | 38 |
| GRANULAR | 1.5 MB | 22 | 44 | 66 |
| ECHO, TAPE ECHO, PING-PONG | 1.1 MB | 29 | 57 | 85 |
| CLOUD | 0.85 MB | 39 | 77 | 114 |
| HALL, PLATE, ROOM, SHIMMER, GATED, SHOEBOX | 0.6 MB | 54 | 106 | 158 |
| TAPE, VINYL, VHS, CHOPPER, PING-PONG II, MAIL ECHO | 0.6 MB | 57 | 113 | 168 |
| REVERSE | 0.46 MB | 71 | 141 | 210 |
| HALL 16, TANK, PITCH FIX | 0.3 MB | over 100 | over 200 | over 300 |
| BBD | 0.16 MB | 212 | 417 | 621 |
| all the others | 6 to 70 kB | hundreds | | |

The longest delay is 3 seconds and has its whole line from the start, so a short echo takes as much as a long one. The
longest hall of a CONVOLVER is 8 seconds.

**Recordings**, stereo.

| | each | at 64 MB | 96 | 128 |
| --- | ---: | ---: | ---: | ---: |
| held whole (a loop, a hit), a second | 0.37 MB | 102 s | 190 s | 277 s |
| streamed from the page, however long: each one sounding at once | 3.6 MB | 10 | 19 | 28 |

A recording over about 5 seconds stays on the page, and the engine has a few seconds of it. It is held as 32-bit numbers.
A 16-bit recording kept in 16 bits would take half.

## Why 256 MB on a desk and 128 MB on a phone

Nothing we ship needs more than 64. The room above it is for songs people make: more than ten long recordings at once,
more than nine racks, or dozens of long echoes.

- **96 MB** has room for 19 racks, 14 built instruments or 19 recordings at once.
- **128 MB** has room for 32 racks (every track), 21 built instruments or 28 recordings. Past that, a phone's processor is
  likely to be the limit, so a phone stops here.
- **256 MB** on a desk is for a song with recordings on every track and long effects over them. It costs nothing until a
  song asks for it.

A browser never takes a page's memory back once it has grown. We do not start a new engine to shrink it: the next small
song would gain at most what one unusual song took, and no shipped song grows it at all.

## The most, while a song loads

The peak was the problem on old phones: River went to 60 MB and Karaoke Mall grew the memory to 80.

| MB from the start of the heap | before | now | in use at the end |
| --- | ---: | ---: | ---: |
| River | 60.0 | 45.6 | 35.8 |
| Karaoke Mall | 64.6, in 80 | 44.3 | 35.4 |
| CITY POP (a band) | 95.9, in 112 | 64.0 | 41.2 |

Most of the peak was not sound. The engine tries out whether a thing fits before it makes it, by taking the blocks and
giving them back. It now looks first at the free piece at the end of the heap. "64.0" in the tables means that such a trial
reached the end of the memory, not that it was all in use.

## The audio thread's own memory

Safari counts the engine's memory twice, so "155 MB beside the page" was 67 MB counted two times and 20 MB of real extra.
That 20 MB was the program's own bytes (7.5) and used messages (about 13). Both are gone: the program is compiled once for
all of a page's engines, and used messages go back to the page. What is left on that thread beside the engine is too small
to see. So no sweep was needed after a load: after ten different songs the thread had 6 MB of rubbish.

The whole page, in WebKit at phone size with River loaded: 409 MB before the last round of this work, 352 now.

## What was too large, and is not

- A drum pad with a built instrument had 32 voices made for it and used one. It has three. (17 MB a band)
- A song's copies each had their own words. They share them. (4 MB for CITY POP)
- A net that two tracks sing by was reckoned for twice.
- Every small effect had the lines of all ten programs of its pack. A TREMOLO took 390 kB and takes 26.
- A stretched clip had the buffers of the largest way of stretching, whatever its own.

## What is still large

| | MB | what it would take |
| --- | ---: | --- |
| 32 tracks' state, in a song of nine | 3 | made for the tracks there are, as the effects are |
| the last 30 seconds of the mix, kept to be taken | 2.8 | made when it is first wanted, and then it has nothing yet |
| the engine's three spare statuses, its queues | 1.5 | shorter queues |
| the meters' taps | 1.9 | made when one is watched |
| a rack, or a built instrument, on a POLY track | 3.7 | voices made as they are wanted; a big chord could then lose a note |
