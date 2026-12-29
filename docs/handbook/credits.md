# Open source credits and source material

Stellate is distributed under the [MIT license](../../LICENSE). Each dependency keeps its own license. See the [dependency lockfile](../../package-lock.json) for exact versions, the [kit manifest](../../kits/manifest.json) for upstream commits and the [browser inventory](../../ui/vendor/README.md) for bundled code and notices.

## Kit runtime and browser

- [command-graph](https://github.com/ftrain/command-graph) and [Zoom Atlas](https://github.com/ftrain/zoom-atlas) supply command behavior and spatial views (MIT). Make upstream fixes there and bring the changes back through the vendor tools.
- [Project Fluent](https://projectfluent.org/) by Mozilla provides message formatting and fallback support (Apache-2.0). Stellate’s own pitch, rhythm and document libraries supply shared music and editing behavior.
- [Marked](https://marked.js.org/) provides the Markdown lexer used for playable cells (MIT). Its license ships in `ui/vendor/licenses`.
- [abc2svg and its music font](../../ui/vendor/licenses/abc2svg.LICENSE) draw notation (LGPL-3.0-or-later). [mp4-muxer](../../ui/vendor/licenses/mp4-muxer.LICENSE) packages video (MIT).
- [TinyLittleOffice](../../ui/vendor/tlo/LICENSE) by Paul Ford edits documents and notes (MIT). The editor includes [Lit](../../ui/vendor/tlo/LICENSE-LIT) (BSD-3-Clause) and [Lucide icons](../../ui/vendor/tlo/LICENSE-LUCIDE) (ISC, with the listed Feather designs by Cole Bemis under MIT).
- [Excalibur](../../ui/lib/excalibur/LICENSE) runs the stage (BSD-2-Clause). [Rapier](../../ui/lib/rapier/LICENSE) simulates the Yard (Apache-2.0).
- The interval tables use `@tonaljs/interval` (MIT). The [lockfile](../../package-lock.json) also records Three.js (MIT) for development.

## Documentation tools

- The [TypeScript](https://github.com/microsoft/TypeScript) compiler API resolves re-exports and source comments (Apache-2.0). The `typescript-api` alias pins the stable 5.9 API separately from the repository’s version 7 CLI.
- [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) and its C and C++ grammars parse native declarations (MIT). Gregor and Menci’s [tree-sitter-wasms](https://github.com/Gregoor/tree-sitter-wasms) supplies prebuilt grammars (Unlicense for the package). Stellate’s own SPL parser, compiler and disassembler supply the language and chip reference.
- [markdown-it](https://github.com/markdown-it/markdown-it) (MIT) gives the build source line maps for inclusions. [github-slugger](https://github.com/Flet/github-slugger) (ISC) assigns heading anchors. [Highlight.js](https://highlightjs.org/) colors examples (BSD-3-Clause).
- Luca Ongaro’s [MiniSearch](https://github.com/lucaong/minisearch) (MIT) ranks the same sections in the browser and terminal. Its license ships with the reader.

## Engine and plug-ins

| Component | What it does | Local notice |
| --- | --- | --- |
| PocketFFT | Fourier transforms | [BSD-3-Clause](../../third_party/pocketfft/LICENSE.md) |
| dr_libs | Audio files | [Unlicense or MIT-0](../../third_party/dr_libs/LICENSE) |
| yyjson | Song data | [MIT](../../third_party/yyjson/LICENSE) |
| musl | Math routines | [MIT and individual source notices](../../third_party/musl-math/COPYRIGHT) |
| Surge tuning library | Tuning files | [MIT](../../third_party/surge-tunings/LICENSE.md) |
| MTS-ESP client | Communicate with an installed tuning service | [0BSD](../../third_party/mts-esp/LICENSE) |
| CLAP | Plug-in interface | [MIT](../../third_party/clap/LICENSE) |
| Box3D, Verstable and the bundled sort | Motion and collisions in the Room | [Box3D](../../third_party/box3d/LICENSE) and [all three notices](../../ui/CREDITS.txt), MIT |

The optional [plug-in build](../../CMakeLists.txt) fetches JUCE 9.0.6. The plug-ins are open source too. They ship under JUCE’s open source license, AGPL 3.0, which then covers each built plug-in as a whole. Stellate’s own code in them stays MIT.

## Instruments, voices and training data

The [sound and media notices](../../ui/CREDITS.txt) identify the source of each group of recordings and describe the edits. Keep those notices with the files. The project’s [MIT license](../../LICENSE) covers Stellate’s own code.

- The GM card, sample library and wave tables draw on Frank Wen’s FluidR3 GM Release 3 (MIT), FreePats (CC0 1.0) and the Versilian Community Sample Library (CC0 1.0). The edited samples keep their source terms.
- The sung vowel cube comes from VocalSet 1.2 by Julia Wilkins, Prem Seetharaman, Alison Wahl and Bryan Pardo (CC BY 4.0). The [six singers](../../ui/docs/singers.md) use pooled VocalSet measurements and the CMU ARCTIC speech databases by John Kominek and Alan W. Black. Soprano and contralto use `slt`, mezzo-soprano uses `clb`, tenor uses `bdl`, and baritone and bass use `rms`. The cards contain weights and measurements. Section 15 of the [notices](../../ui/CREDITS.txt) reproduces the CMU permission grant, credit conditions and disclaimer.
- The shipped VOX-ML card (`ui/cards/vox-ml.bin`) has the `S88VOX4` header and version number 5. The [training script](../../tools/vox2_train/retrain.sh) runs the [version 5 trainer](../../tools/vox2_train/train_vox_v5.py) with five CMU ARCTIC speakers (`bdl`, `slt`, `rms`, `clb` and `jmk`). The CMU notice in section 15 applies here too.
- The [PlayerNet trainer](../../tools/playernet_train/train_cards.mjs) writes `S88PNET1` weights for the bow, brass and wind players, DDSP GM and 16 DDSP family cards. Its [extractor](../../tools/playernet_train/rom_extractor.mjs) reads the sample library, GM card and VocalSet tables. The trainer also uses synthetic examples. The repository has no complete training record for each shipped card.
- [Instrument recognition](../../ui/fit-guess-net.js) uses the weights written by [the fitting tool](../../tools/fit/guess.mjs). Its [source list](../../tools/fit/guess_sources.mjs) separates training folders (`LEARN`) from evaluation material (`JUDGE`). Only the weights ship. The list gives no license for the weights or complete set of recording rights.
- The singer reads the [CMU Pronouncing Dictionary](../../tools/cmudict/LICENSE) under its two-condition BSD-style notice. Stellate implements the letter-to-sound rules described by Elovitz, Johnson, McHugh and Shore in 1976.
- The tabla model uses measurements from Subodh Deolekar’s [Tabla strokes dataset](https://doi.org/10.5281/zenodo.4327350) (CC BY 4.0). The source recordings stay outside the program.
- The [panel inventory](../INSTRUMENT-COVERAGE.md) names each model and its Room object. The [grand piano case](../TABLE-MODELS.md) uses Grab3D’s *Grand piano* (CC0). The keyboard, action and other instrument drawings are Stellate’s own work.

## Scores and practice music

Look up a title in [Score credits](../SCORE-CREDITS.md) for its edition, transcriber, source and terms. The collection includes the Mutopia Project, OpenScore, PDMX, Learn To Play, Snortum Editions, the Fryderyk Chopin Institute, the Internet Archive and transcriptions from printed editions. The [score notices](../../ui/CREDITS.txt) describe the conversions. A share-alike arrangement keeps the license of its edition.

The [piano practice sources](../../ui/notebook/SOURCES.md) list each conversion. Hanon exercises 21–60 use RANOTE transcriptions via Opuslin (CC BY 4.0). The notebook lists Mutopia and Keyframe Library editions as public domain and PDMX data as CC0. It gives no upstream license for the five Keyframe Library files.

For seven transcriptions from printed editions, the [score index](../../ui/spl/scores/index.json) records a public domain assessment without quoting terms from the source.

## Export templates

The [export inventory](../../ui/os/export/README.md) identifies the base set, three effect chains, the drum rack and the portable set embedded in six JavaScript modules. The module headers identify their source files. The [Live donor notes](../../tools/ableton/donor/README.md) describe the sets Paul Ford saved for the base set, effect chains and drum rack. The [Move module](../../ui/os/export/move-donor.js) identifies `Song.abl` at revision `2f69d9e3b`. In that revision, `tools/move/donor/README.md` traces the set to Schwung’s test fixtures.

## Recordings, pictures and type

- The [Archive card](../../ui/cards/archive.json) lists the source recordings for its 115 sounds. The notices identify US government works, CC0 dedications and Public Domain Marks. Two Great 78 Project sources carry no mark. For *Tuning In On The Radio* and *The Okeh Laughing Record*, the index cites US publication before 1926. Stellate dedicates its edits to the public domain under CC0 1.0.
- The separate recording `ui/recordings/to-the-river.mp3` contains the first four lines of Poe’s *To the River*, read by Newgatenovelist for LibriVox. The source carries Public Domain Mark 1.0. A mark records a status claim and grants no license by itself.
- The [photo index](../../ui/photos/index.json) identifies public domain and CC0 images. The pixel icons and nine generated films are original. The [film inventory](../../tools/clips.json) and [notices](../../ui/CREDITS.txt) list the archive cuts. *San Francisco* (1955) supplies *Golden Gate* and *City Drive* under CC BY-SA 3.0. The inventory lists the other archive films as public domain.
- [Departure Mono](../../ui/fonts/DepartureMono-OFL.txt) by Helena Zhang uses SIL OFL 1.1. The [video fonts and individual notices](../../tools/fonts/) use SIL OFL 1.1 too. They are Archivo Black, Michroma, Playfair Display, Orbitron, Oswald, Pacifico, Racing Sans One, Saira Stencil One, VT323, Varela Round and Zilla Slab Bold. The notation font is covered with abc2svg above.
