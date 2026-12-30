# Exchange songs with another application

Use [SongKit](../../../kits/song-kit/SKILL.md) to edit a Stellate document. The export package owns file interchange. It loads on demand. Check the target format before choosing a writer.

| Format | Direction | Entry point |
| --- | --- | --- |
| DAWproject | Read and write | `S88DawProject` |
| Desktop set (`.als`) | Write a set | `S88ToAls` |
| Portable set (`.abl`) | Write a set | `S88Move` |

## Export devices

For `song.export`, select `als` or `dawproject`. The optional `devices` argument accepts
`plugins` (default), `native` (the receiving program’s own devices) or `audio`.
Set `pluginFormat` to `vst3` (default), `au` or, for .dawproject only, `clap`.
A set with plug-ins requires the matching Stellate bundle in the receiving program.
Unzip a .als package before opening it and keep the audio folder beside the set.

`S88SetPlugins` prepares device chains, renders exceptions through the supplied
`render(track, raw, bus?)` callback and decodes embedded state. Track numbers start at zero.
The callback returns a stereo WAV with its name, bytes, track, sample rate in Hz and
frame count. Include render notices in `left` for the set report. When `bus` is
present, print that zero-based bus output to the new audio track numbered by
`track`. A true `raw` requests audio before inserts. The app supplies this callback.
`S88PartsMap` lists the fixed IDs and scales used at export. `S88PluginBank` lists the bundled sample and table names and sample count for offline export. `S88AudioTemplate`
holds the audio channel from the repository example with file names removed.

## Start with a round trip

```include
source:dawproject-package
```

Use a two-section song with a sustained note and a tempo change. Compare the note start, duration and tempo after import. Run `node tests/dawproject.test.mjs` for the automated checks.

## Check the notes at a boundary

```include
source:export-timing
```

## Prepare a portable set

```include
source:move-notes
```

## Package files

| global | file | what it is |
|---|---|---|
| `S88AlsDonor` | `donor.js` | Embedded base `.als` project (`Generic.als`, gzip + base64). |
| `S88AlsDrumRack` | `drumrack.js` | Embedded 16-pad Drum Rack track (`Ableton2.als`, gzip + base64). |
| `S88AlsFxRack` | `fxrack.js` | Embedded audio effect donor chains (`Ableton2.als`, gzip + base64). |
| `S88AlsFxRack2` | `fxrack2.js` | Embedded Phaser/Amp/Cabinet donor chains (`Answers2.als`, gzip + base64). |
| `S88AlsMasterRack` | `masterrack.js` | Embedded Saturator/GlueCompressor/Limiter master chain (`Answers.als`, gzip + base64). |
| `S88LiveDevices` | `live-devices.js` | Parameter grammar and device mapping for .als instruments, effects, master chain, and automation envelopes. |
| `S88Ring` | `ring.js` | A string that rings over the end of its section, kept whole in the exported arrangement. |
| `S88Als` | `als.js` | Pure XML donor-splicing engine that builds `.als` sets. |
| `S88ToAls` | `s88-to-als.js` | Adapter from Stellate 88's `M.song` (including Free-Form clips, 16-pad kits, tempo curves, automation, inserts, sends, and master mix) to `S88Als`. |
| `S88MoveDonor` | `move-donor.js` | Embedded `Song.abl` donor (schema 1.8.2, gzip + base64). |
| `S88Move` | `move.js` | Portable set (`.abl`) exporter enforcing non-overlapping integer-pitch clips and 4×8 Song Mode planning. |
| `S88DawProject` | `dawproject.js` | Bidirectional DAWproject v1.0 XML/ZIP exporter and importer (`metadata.xml`, `project.xml`, tracks, clips, notes, audio references, tempo/meter automation, mixer levels/pans/sends, markers). |
