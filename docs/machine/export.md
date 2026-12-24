# Export

The song as files: the mix, its stems, its notes as MIDI or MusicXML, or all of them in one zip. And the notes of another
program's file as a song: see "Notes in", below.

On the page: the song's menu, **Export** (its address is `#room:export/in`). In the REPL: `export`. In SPL:
`song.export stems=true midi="played" format="24"`. The code is `ui/export-core.js` (rendering and the file formats), `ui/export-worker.js`
(its thread) and `ui/export-page.js` (the dialog, the words, the song made ready). The engine's part is
`Engine::setStems` and `s88_stems`.

## What you can choose

| | |
| --- | --- |
| Files | the mix, the stems, the notes as MIDI, MusicXML or both, as played or as written. MIDI in one file, or one for each sound too (`split=true`) |
| Range | the whole song, a section, the loop, or bars from and to |
| Tail | none, or until it has been under -90 dB for half a second (10 or 30 s at most) |
| Bits | 16 with triangular dither, 24, 32 floating point |
| Rate | 44.1, 48 or 96 kHz. The engine runs at that rate: nothing is resampled |

    export stems midi 24 48 section 2
    export all 32f 96 bars 5-12 tail 3
    export stop

One file comes as it is; more than one come as a zip. The page goes on while it renders, and Stop gives up.

## Notes in

Open or drop a `.mid`, `.midi`, `.kar`, `.rmi`, `.musicxml`, `.xml` or `.mxl` file and it is a new song, one step of undo. A card says
what each part became and what was rounded or left out; from there it can go into the song that was open instead. The command is
`song.import {data | text, name, add}`. The two formats meet in one form, `ui/os/doc/note-score.js`; `midi-file.js` and `musicxml.js`
beside it read and write each. What a song cannot hold is said on the card: one metre and one key, sixteen tracks, sections of whole
bars of sixteenths. `tests/note-files.test.mjs` sends eight songs out and back in both.

## The render

An engine of its own, in a worker, plays the song in blocks of 128 frames, as the page's does. Its delay (the limiter's
lookahead, and the delay compensation of section 69) is taken off, so bar 1 is at the first sample. The Studio's
automation is applied by the page while a song plays, so the render is given it as timed commands, four to a sixteenth.
A lane on a knob of a track's instrument (`host:`, docs/STUDIO-INSTRUMENTS.md) is worked out by `S88Hosts.automation`: the same
edits live play sends, each a step of 1/2000 of the knob's reach or more. `setText` is what changed inside a Drone Lab's state.

**Is it what you hear?** A render is the same, to the bit, as a play begun one second after the song came into the
engine. Parts that run free of the bar (a chorus, an unsynced LFO, breath) start wherever they are, so two plays by hand
differ from each other, and from the render, by as much: nothing in RIVER, -45 dB in ACID HOUSE BAND, and in CHANNEL 88,
which is mostly chorus and voices, about as much as two takes by a player. `tests/export.test.mjs` checks both.

## Stems

Each stem is taken after its own fader and pan, and all start and end together. These add up to `Mix before the
master.wav`, within -100 dB:

- each track that goes straight to the mix
- each GROUP
- each send's return
- `Rest of the mix.wav`, when there is any: the looper, the LOSS return, a coloured desk's bend

A track that goes through a GROUP is in `Stems/In groups`, for use without its GROUP; it is already in the GROUP's stem. A
silent stem is left out, and a mute or a solo counts as it does when you play. The master's fader, transitions,
compressor, tape and limiter are in the mix file alone: they cannot be shared out among the stems.

## MIDI

A format 1 file, 960 ticks to a quarter note: the tempo at each sixteenth where it changes, the time signature, and a
named track for each track that plays notes. **As played** is the engine's MIDI out (section 60): arpeggios, chords,
swing, chance, bends and controllers. **As written** is the patterns on the grid. AUDIO tracks have no notes.

An engine bar is sixteen sixteenths whatever the time signature says, so in 3/4 the file's bar lines are not the Studio's.

## Limits

- A WAV or a zip holds 4 GB at most; it says so and stops.
- In a plugin only the MIDI as written can be exported: the host records the sound.
