# Vendored Browser Libraries (`ui/vendor/`)

Offline-first, zero-dependency libraries shipped directly with Stellate 88 so the
app works with no build step and no remote CDN requests. Every library defines its
own natural global (never an `S88*` global) and works in browsers (and Node where
supported by consumers and tests). For the full open source inventory and generated
notices across the whole project, see [docs/handbook/credits.md](../../docs/handbook/credits.md)
(generated from [credits.json](../../credits.json) by `node tools/credits.mjs`).

| File | Package & Version | License | Global | Consumer(s) |
| --- | --- | --- | --- | --- |
| `abc2svg-1.js` | `abc2svg` `1.22.1` (2022-09-13) | LGPL-3.0-or-later ([`licenses/abc2svg.LICENSE`](licenses/abc2svg.LICENSE)) | `abc2svg` | `ui/room-score.js`, `ui/os/music/abc.js` |
| `abc2svg.ttf` | `abc2svg` glyph font (paired with `1.22.1`) | LGPL-3.0-or-later ([`licenses/abc2svg.LICENSE`](licenses/abc2svg.LICENSE)) | — (font) | `ui/room-score.js` / SVG notation |
| `mp4-muxer.js` | `mp4-muxer` `5.2.2` (`build/mp4-muxer.js`) | MIT ([`licenses/mp4-muxer.LICENSE`](licenses/mp4-muxer.LICENSE)) | `Mp4Muxer` | `ui/os/host/encoder.js` |
| `marked.js` | `marked` `18.4.4` (`lib/marked.umd.js`) | MIT ([`licenses/marked.LICENSE`](licenses/marked.LICENSE)) | `marked` | `ui/chapter.js` (`S88Chapter`) |
| `codemirror.js` | CodeMirror 6 (`@codemirror/view` `6.44.5`, `state`, `language`, `commands`, `autocomplete`, `lint`, `@lezer/highlight`) | MIT ([`licenses/codemirror.LICENSE`](licenses/codemirror.LICENSE)) | `CodeMirror` | `ui/kit/spl-cm.js` (`ui/room-script.js`, `ui/kit/spl-builder.js`) |

Two more, modules and not globals, have folders of their own: [Excalibur](../lib/excalibur/README.md) `1.0.1`, BSD-2-Clause,
for `ui/stoats-stage.js`, and [Rapier](../lib/rapier/README.md) `0.21.0`, Apache-2.0, for `ui/os/core/yard-world.js`.
`ui/table/hand.wasm` is ours, and has Box3D in it (`third_party/box3d`, MIT; `sh wasm/hand.sh` builds it).

## Packaging notes

- `mp4-muxer.js` is a verbatim upstream build.
- `marked.js` is `lib/marked.umd.js` with the trailing `//# sourceMappingURL=`
  comment removed so offline DevTools emits no 404 warnings.

## Updating

1. Run `npm pack <pkg>@<version>` in a temporary directory outside the repo
   (do not add runtime dependencies to root `package.json`).
2. Extract the archive and replace the file in `ui/vendor/` using the same
   packaging rule noted above.
3. Replace `ui/vendor/licenses/<name>.LICENSE` with the upstream license file.
4. Update the version column in this README and run:
   - `node tools/os_packages.mjs --check`
   - `node tests/third-party-web.test.mjs`
   - `node tests/browser/run.mjs room-export` and `node tools/build.mjs web`
5. For `abc2svg-1.js` and `abc2svg.ttf`, pull matching releases from
   `https://chiselapp.com/user/moinejf/repository/abc2svg` and verify
   `node tests/abc-notation.test.mjs`.

## Rich text and document editing

The map uses TinyLittleOffice 2.0.0 by Paul Ford. The [document bundler](../../tools/atlas/make_tlo_doc.mjs) writes `tlo/doc.js`. The [text bundler](../../tools/atlas/make_tlo_text.mjs) supplies `tlo/text.js` and `tlo/text.css`. Keep all three notices with the bundle.

| Code or artwork | Notice |
| --- | --- |
| TinyLittleOffice | [MIT](tlo/LICENSE) |
| Lit | [BSD-3-Clause](tlo/LICENSE-LIT) |
| Lucide icons and the icons derived from Feather | [ISC and MIT respectively](tlo/LICENSE-LUCIDE) |
