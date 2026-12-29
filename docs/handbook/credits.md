# Open source credits

Stellate is distributed under the [MIT license](../../LICENSE). Each dependency keeps its own license. See the [dependency lockfile](../../package-lock.json) for exact versions, the [kit manifest](../../kits/manifest.json) for upstream commits and the [browser inventory](../../ui/vendor/README.md) for bundled code and notices.

## Kit runtime

- [command-graph](https://github.com/ftrain/command-graph) and [Zoom Atlas](https://github.com/ftrain/zoom-atlas) supply command behavior and spatial views (MIT). Make upstream fixes there and bring the changes back through the vendor tools.
- [Project Fluent](https://projectfluent.org/) by Mozilla provides message formatting and fallback support (Apache-2.0). Stellate’s own pitch, rhythm and document libraries supply shared music and editing behavior.
- [Marked](https://marked.js.org/) provides the Markdown lexer used for playable cells (MIT). Its license ships in `ui/vendor/licenses`.

## Documentation tools

- Microsoft’s [TypeScript](https://github.com/microsoft/TypeScript) compiler API resolves re-exports and source comments (Apache-2.0). The `typescript-api` alias pins the stable 5.9 API separately from the repository’s version 7 CLI.
- [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) and its C and C++ grammars parse native declarations (MIT). Gregor and Menci’s [tree-sitter-wasms](https://github.com/Gregoor/tree-sitter-wasms) supplies prebuilt grammars (Unlicense for the package). Stellate’s own SPL parser, compiler and disassembler supply the language and chip reference.
- [markdown-it](https://github.com/markdown-it/markdown-it) (MIT) gives the build source line maps for inclusions. [github-slugger](https://github.com/Flet/github-slugger) (ISC) assigns heading anchors. [Highlight.js](https://highlightjs.org/) colors examples (BSD-3-Clause).
- Luca Ongaro’s [MiniSearch](https://github.com/lucaong/minisearch) (MIT) ranks the same sections in the browser and terminal. Its license ships with the reader.

## Native audio and data

The engine uses [PocketFFT](../../third_party/pocketfft/) for Fourier transforms, [dr_libs](../../third_party/dr_libs/) for audio files and [yyjson](../../third_party/yyjson/) for JSON. The [musl math routines](../../third_party/musl-math/) keep numerical results consistent across targets. The [Surge tuning library](../../third_party/surge-tunings/) and [MTS-ESP](../../third_party/mts-esp/) support tuning. Consult the license and attribution files in each directory when redistributing a build.
