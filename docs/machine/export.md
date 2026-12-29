# Export

Choose **Export** in the song menu (`#room:export/in`), type `export` in the REPL or run `song.export stems=true midi="played" format="24"` in SPL.

- **Share a finished track.** Export the mix. Choose the range, sample rate and bit depth [below](#what-you-can-choose).
- **Remix elsewhere.** Export [stems](#stems). Use the group outputs or their member tracks to avoid counting the same part twice.
- **Move notes between programs.** Choose [MIDI](#midi) or MusicXML. To bring notes into Stellate, see [Notes in](#notes-in).

The [export dialog](../../ui/export-page.js) prepares the song. A [worker](../../ui/export-worker.js) runs [the renderer and encoders](../../ui/export-core.js) separately from playback.

## What you can choose

| Setting | Choices |
| --- | --- |
| Files | the mix, the stems, the notes as MIDI, MusicXML or both, as played or as written. MIDI in one file, or one for each sound too (`split=true`) |
| Range | the whole song, a section, the loop, or bars from and to |
| Tail | none, or until it has been under -90 dB for half a second (10 or 30 s at most) |
| Bits | 16 with triangular dither, 24, 32 floating point |
| Rate | 44.1, 48 or 96 kHz. The engine runs at that rate: nothing is resampled |

    export stems midi 24 48 section 2
    export all 32f 96 bars 5-12 tail 3
    export stop

A single file downloads directly. Multiple files arrive in one ZIP archive. You can keep working while the export runs. Select **Stop** to cancel it.

## Notes in

Open or drop a `.mid`, `.midi`, `.kar`, `.rmi`, `.musicxml`, `.xml` or `.mxl` file. Stellate creates a new song in one undo step. Review the import card to see how it assigned each part, what it rounded and what it left out. You can add the parts to the previous song from the same card.

The command is `song.import {data | text, name, add}`. [The shared score format](../../ui/os/doc/note-score.js) accepts one meter, one key, up to 16 tracks and sections of whole bars divided into sixteenths. The 16-track limit belongs to this importer. The [song format](song.md#1-the-song) supports up to 32.

[The MIDI reader and writer](../../ui/os/doc/midi-file.js) and [their MusicXML counterparts](../../ui/os/doc/musicxml.js) use the same score format. [Round-trip tests](../../tests/note-files.test.mjs) export and reimport eight songs in both formats.

## The render

The worker runs a separate engine in blocks of 128 frames. It trims the limiter’s look-ahead and [delay compensation](mix.md#69-delay-compensation) so the first sample aligns with bar 1.

During playback the Studio applies automation. For export it sends timed commands, four per sixteenth note. A `host:` lane uses `S88Hosts.automation` for [instrument parameters](../STUDIO-INSTRUMENTS.md), with a minimum change of 1/2000 of the knob’s range. `setText` carries changes to Drone Lab state.

**Is it what you hear?** A render is the same, to the bit, as a play begun one second after the song came into the
engine. Parts that run free of the bar (a chorus, an unsynced LFO, breath) start wherever they are, so two plays by hand
differ from each other, and from the render, by as much: nothing in RIVER, -45 dB in ACID HOUSE BAND, and in CHANNEL 88,
which is mostly chorus and voices, about as much as two takes by a player. `tests/export.test.mjs` checks both.

## Stems

For a native export, configure [the engine](../../src/stellate88/Engine.h) before rendering.

```include
cpp-stellate88-engine#s88enginesetstems
```

For WebAssembly, use [the C interface](../../src/stellate88/WasmApi.cpp).

```include
c-wasm-api#s88_stems
```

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

Export creates a format 1 file with 960 ticks per quarter note, a time signature and a named track for each part that plays notes. It records tempo changes at sixteenth-note boundaries. AUDIO tracks contain recordings and have no notes.

- **As played** captures [the engine’s MIDI output](recording.md#60-midi-out-and-the-clock), including arpeggios, chords, swing, chance, bends and controllers.
- **As written** preserves the patterns on the grid.

An engine bar is sixteen sixteenths whatever the time signature says, so in 3/4 the file's bar lines are not the Studio's.

## Limits

- A WAV or a zip holds 4 GB at most; it says so and stops.
- In a plugin only the MIDI as written can be exported: the host records the sound.
