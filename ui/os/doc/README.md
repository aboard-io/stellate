# doc: the song as a document

Every change to a song is a list of **ops**. Each one is checked against the schema, inverted for undo, and sent to the
engine as values. Nothing else edits the song. `src/stellate88/Fold.cpp` mirrors `fold.js`, step for step.

## Public API

- **`S88Ops`**: the ops and pure functions over them.
  - `set(path, value)`, `insert(path, at, item)`, `remove(path, at)`, `move(path, at, n, to)`, `splice`
  - `apply(song, op)`, `applyAll`, `invert`, `invertAll`, `diff(a, b)`, `equal`, `clone`, `get(song, path)`, `describe(op)`
- **`S88VideoLab`** (`video-lab.js`) validates picture tracks, sources and control addresses.
- **`S88Schema`**: the song's shape, field by field.
  - `at(path)`: the field's type, range and default.
  - `check(song)` and `checkOp(song, op)`.
  - `readSong(song)`: check version 5 and fill document defaults.
  - The constructors: `song`, `track`, `pattern`, `note`, `scene`, `section`, `prog`, `chord`, `lane` ...
  - The lane tables: `LANE`, `LANE_SHAPES`.
- **`S88Settings`**: the settings in words. What each is called, which group it is in and in what order it matters.
  - `how(node, key)`: how one is turned (range, step, curve, unit, choices) and how its value reads.
  - `layer(op)`: a layer's settings, by the names its kind gives them.
- **`S88Doc`**: the store.
  - `load(song)`, `dispatch(ops, {label, merge})`, `undo()`, `redo()`, `canUndo()`, `canRedo()`, `history`, `future`.
  - `sync()`: edits made in place become ops.
  - `fromEngine(ops)` and `engineSong(song)`.
  - `listeners`.
- **`S88SectionCut`** keeps the progression and its home chord, program changes and transitions in place across section cuts. `section.split` takes a section index `k` and a bar offset `at`, both from zero.
- **`S88Cells`**: the clips of a track where they are on the bars: `of`, `clips`, `at`, `move`, `trim`, `split`, `clear`, `kept`, `paste`. Each gives `{ ops }`, or `{ why }` in words.
  - `fits`, `reaches`, `cuts`, `takes`: why a clip cannot be moved, trimmed, cut or pasted there, or nothing. They are quick, for a drag to ask.
  - `notes(song, t, clip)`: the notes of a clip as they are played, `[{ at, note, sub, time, quiet }]`, for a picture of it.
  - `fitted(song, ops, say)`: ops that put recordings, with the ops that make the song long enough for them, and short again after. If it cannot be, none, and `say` is told why.
- **`S88CellMusic`**: what a clip is, apart from how it is written: the music under it, which goes round for ever.
  - `heard(song, t, music, from, to, when)`: the notes of a stretch of it as the engine plays them: variants, conditions, chances, LINKS, LIFE.
  - `read(...)`: what a hand has changed in the notes that were written for a clip, put into its music.
  - `music`, `sameMusic`, `alike`, `plain`, `period`: music taken out of a pattern, and compared.
- **`S88Edits`, `S88Clips`, `S88FreeForm`**: the song's larger edits, as ops, and pure Free-Form timeline helpers.
- **`S88Sung`**: the notes sung in a recording (`clip.sung`): found, moved, put in tune, cut and joined, as pure functions.
- **`S88Heard`** in `heard.js` finds a pattern pass from a song position and maps written notes to piano rows and back. The editor supplies the pass start as `heardAt` in song sixteenths. Commands without it use written keys.
- **`S88Lock`**: the lines a pitch is drawn to on a track (the key, the chord of the moment, a scale or tuning at its cents), and the grid its time is drawn to. One lock for the sheet and the note editor.
- **`S88SendsToBuses`**: build return buses for the composer and library chains.
- **`S88Chalk`**: what is drawn on a track's sheet, read as notes: `read`, `notes`, `write` (into clips, as ops), `rub`, `change`.
  - Tracks, patterns, scenes, sections, subs, variants, mangles, lanes and notes, e.g. `addTrack`, `removeTrack`,
    `moveSection`, `addSub` ...
  - `S88FreeForm`: `SECONDS`/`BEATS`/`SMPTE` conversion with tempo-map integration, piecewise-linear warp mapping, fade gain curves, clip move/resize/split/convert, and marker helpers.
  - `keyRemap`: a hook the desk's logic fills, for a key's remap when tracks move.
- **`S88Recordings`**: the sound files the program comes with (`ui/recordings`), each with its id, who made it and its licence.
- **`S88SubTypes`**: the types of SUB (NOTES, LINKS, LIFE), one entry each. Its header says how to add one.
  - `ids`, `get(id)`, `of(sub)`, `fields(builders)` (for the schema). `S88Edits.setSubType` changes a SUB's type.
- **`S88SubLife`**: a LIFE SUB: its rows and columns, its pictures as notes (`notesOf`), its settings kept to their ranges.
- **`S88Names`**: names the machine gives: scenes (`sceneNames`), copies (`copyName`), `nameFor`.
- **`S88Fold`**: a pattern folded to the notes it plays (`notes`, `len`).
- **`S88SongSpl`**: a song as an SPL script.
- **`S88Limits`**: what a song may use of the engine, and the ops that set it.
  - `write(song, {about})`: the script that makes it, a line a bar.
  - `build(value)`: the song from what a script gives `song.put`, or an error in plain words.
  - `alone(src)`: true for a script that only puts a song. `plain(song)`: a song to compare.
- **`S88GmTable`**: the single General MIDI table (programs 0..127 and drum kit 128): which sound plays each (`model`, `synth`, or `network`), its measured loudness trim and reason, and `patch(p, opts)`.
- **`S88Score`**: notes from or for another program, as one plain score: `toSong(score, {patches, kits, into})`, `fromSong(song, {from, to})`, the General MIDI sounds and drums.
- **`S88ScoreMarks`**: what the signs in a score ask for, and what the score player goes by (docs/SCORE-PLAYER.md).
- **`S88ChordMove`**: a hand changes a chord and the notes that are written by hand go along, in the note editor; those that fit it already stay.
- **`S88ScoreFollow`**: a score's phrases, tune, swells and tempo go with its sections and tracks, whatever moves them.
- **`S88MidiFile`**: that score as a Standard MIDI File: `read(bytes, name)`, `write(score)`, `split(score)`.
- **`S88Zip`**: zero-dependency pure-JS ZIP reader/writer (stored sync + deflate-raw async, CRC32 verified) used by `.mxl` and `.dawproject`.
- **`S88MusicXml`**: that score as MusicXML: `open(bytes, name)` (an .mxl too), `read(text)`, `write(score)`, `writeMxl(score)`, `writeMxlSync(score)`.
- **`S88ScoreEngrave`**: pure vector MusicXML-aligned SVG score engraver (zero ABC / zero `abc2svg`): `engrave(scoreDoc, opts)` (returning `{ svg, sig, sigWidth, width, height, staves, staffBoxes, bars, marks, ties, hits, geom }`), `engraveWindow(staves, bars)`, `renderPattern(song, t, p, opts)`, `svgFile(scoreDoc, opts)`.
- **`S88ScoreWindow`**: some bars of a score engraved alone, for a page that draws only what is seen: `engrave(staves, bars)`, `weigh(staves, bars)`; `halves(notes)` for a piano's two hands, `fingers(notes, left)` worked out.

## Files

- `ops.js`
- `names.js`
- `fold.js`
- `sub-life.js`
- `sub-types.js`
- `schema.js`
- `edits.js`
- `recordings.js`
- `freeform.js`
- `store.js`
- `song-spl.js`
- `gm-table.js`
- `piece-chords.js` (`S88PieceChords`, waits until `S88Piece` asks for it): `findChords(song, pickup)` reads the arrangement. `withChords(song, line)` divides the line among its scenes for `prog.find` and `node tools/import_midi.mjs --chords`.
- `piece.js` (`S88Piece`): the song as a written piece: bars of its own metre through the whole song, and two hands
- `note-score.js`
- `midi-file.js`
- `score-marks.js`
- `score-follow.js`
- `chord-move.js`
- `zip.js`
- `musicxml.js`
- `score-engrave.js`
- `score-window.js`

Uses: engine (its tables) and music. The kernel calls up to no page: where a page's logic is needed, it offers a hook.
It is strictly type-checked (`tsconfig.json`). Its shapes are in `ui/types/kernel.d.ts`.

The generated **S88InstrumentKit** owns the instrument registry. **S88InstrumentSpecs** and **S88InstrumentFamilies** are compatibility views. **S88DrumZones** lists the model kit zones.
