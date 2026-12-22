# Limits
<!-- appendix -->

A limit is the largest or smallest value that the program accepts. This page lists the limits that you can meet, in tables by subject. [The song format](song-format.md) has the range of every single field.

When you pass a limit of a song, the command does nothing, or it stops at the limit and says so. When you pass a limit of a script, the script ends with an error.

## What a song may use

A song can carry limits of its own, for a piece that has to stay small or sound rough. A new song has none, and is free to use all that the computer can do.

Table: The limits of a song

| Name | Range | What happens past it |
| --- | --- | --- |
| `tracks` | 1 to 16 | Later tracks are silent. They stay in the song. |
| `voices` | 1 to 1,024 | A new note ends the least audible one. |
| `operators` | 1 to 65,535 | The same, counted in [places](#voices-that-sound-at-once). |
| `slots` | 1 to 4 | Later operators of each sound are silent. They stay in the song. |
| `effects` | 1 to 65,535 cycles | An insert that does not fit passes its sound through unchanged. |
| `rate` | 1,000 to 192,000 Hz | The mix has this sample rate, so higher sounds are lost. |
| `bits` | 1 to 24 | The mix has words of this length. Few bits add noise. |
| `memory` | 64 to 1,048,576 KB | A sample, table, take or cube that does not fit is refused. |
| `converter` | CLEAN, LADDER, 8-BIT | Every track uses it, unless the track has its own. |

A `rate` above the rate of the computer's sound has no effect. No page of the Studio sets these limits. Use [`limits.set`](ref/cmd-song.md#limits-set) and [`limits.converter`](ref/cmd-song.md#limits-converter) in a script or at the console:

```spl
song.init
limits.set key="voices" value=8
limits.set key="bits" value=12
limits.converter value="LADDER"
say song.limits
```

A `value` of 0 removes a limit, and `limits.converter value="SONG"` removes the converter.

### Named sets of limits

[`limits.preset`](ref/cmd-song.md#limits-preset) replaces all the limits with a set.

| Set | Holds |
| --- | --- |
| FREE | No limits |
| 16 BIT 44 KHZ | `rate` 44,100 and `bits` 16 |
| 256 OPERATORS | `operators` 256, `effects` 1,536 and `memory` 2,048 |
| 32 OPERATORS | `voices` 16 and `operators` 32 |
| 12 BIT 26 KHZ | `tracks` 8, `voices` 8, `rate` 26,040, `bits` 12, `memory` 768 and `converter` LADDER |
| 8 BIT 22 KHZ | `tracks` 4, `voices` 4, `rate` 22,050, `bits` 8, `memory` 512 and `converter` 8-BIT |
| 3 VOICES | `tracks` 3 and `voices` 3 |

### A song without the field

Some songs have no `limits` field. Such a song has 256 places for notes, 1,536 cycles for effects with 1,536 more for each group, and 2 MB for samples and tables. [The processor window](memory.md#choosing-how-many-notes-sound-at-once) can raise the places to 512 or 2,048, and the memory is then 8 MB with 40 MB more for long samples. The first limit that you set on the song keeps these amounts as limits.

## Song

| What | Limit |
| --- | --- |
| Tracks | 1 to 16 |
| Tempo | 20 to 300 beats per minute |
| Swing | 50 to 75 percent |
| Points in the tempo curve | 256 |
| Meter | 1 to 32 beats, of a whole note to a sixteenth |
| Scenes | 1 to 64 |
| Sections in the arrangement | 512 |
| Bars in one pass of a section | 1 to 256 |
| Repeats of a section | 1 to 64 |
| Automation curves | 64, each of 256 points |
| Name of the song, a track or a sound | 24 characters |
| Name of a pattern, a scene or a group | 16 characters |
| Undo steps | 200 |

## Patterns and notes

| What | Limit |
| --- | --- |
| Patterns in a track | 64 |
| Steps in a pattern | 1 to 256 |
| Notes in a pattern | 4,096 |
| Keys | 0 to 127, where C4 is 60 |
| Length of a note | 0.01 to 256 steps |
| Velocity | 1 to 127 |
| Repeats of a note | 1 to 8 |
| Shift of a note, early or late | 100 percent of a step |
| Mangles in a pattern | 16 |
| Mangles in an operator | 2 |
| Lanes in a pattern | 32 |
| Subs in a pattern | 8, which do not overlap |
| Variants of a sub | 16, each played 1 to 16 times |

## Chords and tuning

| What | Limit |
| --- | --- |
| Chord sequences | 64 |
| Chords in a sequence | 512 |
| Length of a chord | 0.25 to 256 beats |
| Change of key for one chord | 12 semitones, up or down |
| Steps in a tuning | 256 |

## Sounds

| What | Limit |
| --- | --- |
| Operators in a sound | 4 |
| Voices of an operator in unison | 8 |
| Partials of an operator | 16 |
| Low-frequency oscillators | 4 |
| Routes | 32 |
| Points in a drawn envelope | 16 |
| Paths in a sound | 4, each of 16 places |
| Paths in the library of a song | 32 |
| Pads on a drum track | 8 |
| Extra sounds on a track | 15 |
| Singers in a VOICE operator | 4 |
| Rows in a table of the music driver | 32 |
| Values in a macro of a chip sound | 64 |
| Waves in the memory of a chip sound | 8, each of 32 steps |

## Wavetables and cubes

| What | Limit |
| --- | --- |
| Wavetables drawn in a song | 64 |
| Frames in a wavetable | 64 |
| Cubes recorded in a song | 16 |
| Frames in a cube | 512, as 8 by 8 by 8 |

## Voices that sound at once

Each operator of a note takes places from one pool. When the pool is empty, the program fades out the least audible voice. The pool has the size of the limit `operators`. [Memory](memory.md) describes how to stay inside it.

One track can play at most 32 voices.

| Operator | Places for each voice |
| --- | --- |
| OSC, FM, PD | 1 |
| PLUCK, SAMPLE, SHAPER, CHAOS | 2 |
| TABLE, SPLICE, FM4, WIND, BRASS | 3 |
| PHYS, VECTOR, FM6, GUITAR, STRUCK | 4 |
| VOICE for each singer, DRUM, ADD, FORMANT, PIANO | 6 |
| WILD | 6 |
| BUILT | 8 or more, by the instrument |
| NET | The sum of the models in its patch |
| SPECTRA | 12 |

These things change the number of places:

- Unison multiplies it, except for VOICE, PLUCK, DRUM and the noises.
- The SUPERSAW wave of OSC takes 3 and the ADDITIVE wave takes 2.
- A TABLE whose set is computed takes 1, or 2 when it moves.
- A filter adds 1 or more to the note.

## Mixer and effects

| What | Limit |
| --- | --- |
| Send effects | 3 |
| Inserts on a track or a group | 3 |
| Inserts on a pad | 1 |
| Groups | 4 |
| Controls of an insert | 16 |
| Cycles for effects | The limit `effects` |
| Delay that is made up between tracks | 16,383 samples |

A song can also have a limit on the processing of its effects. The program then pays for the three send effects first, then the inserts of the groups, then the inserts of the tracks in order. An insert that does not fit passes its sound through unchanged. [Inserts](ref/ref-inserts.md) and [Effects](ref/ref-effects.md) have the cost of each.

## Recordings and memory

| What | Limit |
| --- | --- |
| Memory for samples, drawn tables and cubes | The limit `memory`, or 512 MB in a browser and 1 GB in the plugin |
| Longest sample | 10 minutes |
| Memory for the takes of AUDIO tracks | 1 GB, about 46 minutes in stereo at 48 kHz |
| Longest take | 1 hour |
| Clips on an AUDIO track | 256 |
| Times that a clip repeats | 64 |
| Comps on an AUDIO track | 64, each of 64 lanes |
| Takes saved in a song file | 300 MB |
| Loops in the looper | 4, each of 30 seconds |
| Layers that the looper can undo | 8, or fewer in a long loop |
| Impulse of a CONVOLVER | 8 seconds |

The samples that come with the program do not count.

## MIDI

| What | Limit |
| --- | --- |
| Key zones | 8 |
| Ports out | 4 |
| Channels | 16 |
| Offset of a port | 100 ms early to 200 ms late |

## Video

| What | Limit |
| --- | --- |
| Layers | 4 |
| Size of the picture | 320 by 200, or 384 by 216 |
| Frames in a second | 25 or 30 |
| Frames in a painted clip | 64 |
| Colours in a clip | 256 of 4,096 |
| Cues on the timeline | 8,000 |
| Bars that a cue can be on | 1,000 |
| Shapes in a motion scene | 16, each with 32 keys |
| Words of a layer | 49 characters |

## Words

| What | Limit |
| --- | --- |
| Lyric of a track | 2,000 characters |
| Syllable on a note | 24 characters |
| Sounds of a syllable | 64 characters, and 24 sounds |

## Scripts

[SPL evaluation](spl-evaluation.md#limits) has the messages for the first table.

| What | Limit |
| --- | --- |
| Steps in a run | 50,000,000, or 5,000,000 for a line at a console |
| Commands in a run | 5,000 |
| Times round a `repeat` | 1,048,576 |
| Items in a list, or characters in a joined string | 65,536 |
| Calls inside one another | 256 |
| Libraries | 128 |

An effect and a mangle written in SPL have limits of their own.

| What | Effect | Mangle |
| --- | --- | --- |
| Knobs | 16 | 4 |
| Delay lines | 8, of 25.6 seconds in all | None |
| Times round a `repeat` | 64 | - |
| Calls inside one another | 8 | - |
| Designs in a song, of all kinds | 64 | 64 |

## Related topics

- [Memory](memory.md) for how to stay inside the pool, the processing and the memory
- [The song format](song-format.md) for the range of every field
- [SPL evaluation](spl-evaluation.md) for the limits of a run

<!-- Song, Patterns, Chords, Sounds, Wavetables, Video, Words: ui/os/doc/schema.js and ui/model.js (MAX_*, BUDGET, DSP_CAPACITY). Undo: ui/os/doc/store.js (LIMIT). Limits: src/stellate88/SongLimits.h and .cpp, ui/os/doc/limits.js. Voices: src/stellate88/Model.h (numVoices, poolSmall, poolMedium, poolLarge) and Model.cpp (OP_COST, opCost, unisonOf). Memory: SongLimits.cpp memoryRules, docs/machine/recording.md 44.4 and 44.12. Recording: ui/os/app/audio.js, src/stellate88/Looper.h (loopSecs), docs/machine/recording.md. Delay: docs/machine/mix.md 69. MIDI: ui/os/app/zones.js. Scripts: ui/os/core/spl.js (MAX_*), ui/os/core/spl-effect.js, ui/os/core/spl-mangle.js, ui/os/core/micro.js (LINE_SECS). -->
