# Exchange songs with another application

Use [SongKit](#/song-kit) to edit a Stellate document. The export package owns file interchange. It loads on demand. Check the target format before choosing a writer.

| Format | Direction | Entry point |
| --- | --- | --- |
| DAWproject | Read and write | `S88DawProject` |
| Live 12 | Write a set | `S88ToAls` |
| Ableton Move | Write a set | `S88Move` |

## Start with a round trip

```include
source:dawproject-package
```

Use a two-section song with a sustained note and a tempo change. Compare the note start, duration and tempo after import. Run `node tests/dawproject.test.mjs` for the automated checks.

## Check the notes at a boundary

```include
source:export-timing
```

## Prepare a Move set

```include
source:move-notes
```

## Package files

| global | file | what it is |
|---|---|---|
| `S88AlsDonor` | `donor.js` | Embedded base Live 12 `.als` donor (`Generic.als`, gzip + base64). |
| `S88AlsDrumRack` | `drumrack.js` | Embedded Live 12 Suite 16-pad Drum Rack track (`Ableton2.als`, gzip + base64). |
| `S88AlsFxRack` | `fxrack.js` | Embedded Live 12 audio effect donor chains (`Ableton2.als`, gzip + base64). |
| `S88AlsFxRack2` | `fxrack2.js` | Embedded Phaser/Amp/Cabinet donor chains (`Answers2.als`, gzip + base64). |
| `S88AlsMasterRack` | `masterrack.js` | Embedded Saturator/GlueCompressor/Limiter master chain (`Answers.als`, gzip + base64). |
| `S88LiveDevices` | `live-devices.js` | Parameter grammar and device mapping for Live 12 instruments, effects, master chain, and automation envelopes. |
| `S88Ring` | `ring.js` | A string that rings over the end of its section, kept whole in the exported arrangement. |
| `S88Als` | `als.js` | Pure XML donor-splicing engine that builds valid Live 12 `.als` sets. |
| `S88ToAls` | `s88-to-als.js` | Adapter from Stellate 88's `M.song` (including Free-Form clips, 16-pad kits, tempo curves, automation, inserts, sends, and master mix) to `S88Als`. |
| `S88MoveDonor` | `move-donor.js` | Embedded Ableton Move `Song.abl` donor (schema 1.8.2, gzip + base64). |
| `S88Move` | `move.js` | Ableton Move `.abl` exporter enforcing non-overlapping integer-pitch clips and 4×8 Song Mode planning. |
| `S88Zip` | `zip.js` | Zero-dependency pure-JS ZIP reader/writer (stored sync + deflate-raw async, CRC32 verified). |
| `S88DawProject` | `dawproject.js` | Bidirectional DAWproject v1.0 XML/ZIP exporter and importer (`metadata.xml`, `project.xml`, tracks, clips, notes, audio references, tempo/meter automation, mixer levels/pans/sends, markers). |
