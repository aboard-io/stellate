# Vendored Browser Libraries (`ui/vendor/`)

Offline-first, zero-dependency libraries shipped directly with Stellate 88 so the
app works with no build step and no remote CDN requests. Every library defines its
own natural global (never an `S88*` global) and works in browsers (and Node where
supported by consumers and tests).

| File | Package & Version | License | Global | Consumer(s) |
| --- | --- | --- | --- | --- |
| `abc2svg-1.js` | `abc2svg` `1.22.1` (2022-09-13) | LGPL-3.0-or-later ([`licenses/abc2svg.LICENSE`](licenses/abc2svg.LICENSE)) | `abc2svg` | `ui/room-score.js`, `ui/os/music/abc.js` |
| `abc2svg.ttf` | `abc2svg` glyph font (paired with `1.22.1`) | LGPL-3.0-or-later ([`licenses/abc2svg.LICENSE`](licenses/abc2svg.LICENSE)) | — (font) | `ui/room-score.js` / SVG notation |
| `fflate.js` | `fflate` `0.8.4` (`umd/index.js`) | MIT ([`licenses/fflate.LICENSE`](licenses/fflate.LICENSE)) | `fflate` | `ui/os/core/png.js` (`S88PNG`) |
| `mp4-muxer.js` | `mp4-muxer` `5.2.2` (`build/mp4-muxer.js`) | MIT ([`licenses/mp4-muxer.LICENSE`](licenses/mp4-muxer.LICENSE)) | `Mp4Muxer` | `ui/os/host/encoder.js` |
| `webm-muxer.js` | `webm-muxer` `5.1.4` (`build/webm-muxer.js`) | MIT ([`licenses/webm-muxer.LICENSE`](licenses/webm-muxer.LICENSE)) | `WebMMuxer` | `ui/os/host/encoder.js` |
| `marked.js` | `marked` `18.4.4` (`lib/marked.umd.js`) | MIT ([`licenses/marked.LICENSE`](licenses/marked.LICENSE)) | `marked` | `ui/chapter.js` (`S88Chapter`) |
| `midi-file.js` | `midi-file` `1.2.4` (`lib/midi-parser.js` + `lib/midi-writer.js`) | MIT ([`licenses/midi-file.LICENSE`](licenses/midi-file.LICENSE)) | `MidiFileLib` | `ui/os/doc/midi-file.js` (`S88MidiFile`), `ui/export-worker.js` |
| `tonal.js` | `tonal` `6.20.1` (`browser/tonal.min.js`) | MIT ([`licenses/tonal.LICENSE`](licenses/tonal.LICENSE)) | `Tonal` | `ui/os/music/theory.js` (`S88Chords`) |

## Packaging notes

- `fflate.js`, `mp4-muxer.js`, and `webm-muxer.js` are verbatim upstream builds.
- `marked.js` is `lib/marked.umd.js` with the trailing `//# sourceMappingURL=`
  comment removed so offline DevTools emits no 404 warnings.
- `midi-file.js` wraps upstream `lib/midi-parser.js` and `lib/midi-writer.js`
  (with their per-file `module.exports` lines omitted) inside a single strict
  browser + Node UMD factory exporting `MidiFileLib = { parseMidi, writeMidi }`
  with no `require()`, `process`, or `Buffer` usage.
- `tonal.js` is `browser/tonal.min.js` with the trailing `//# sourceMappingURL=`
  comment removed and a one-line CommonJS footer
  (`if (typeof module === "object" && typeof module.exports === "object") module.exports = Tonal;`)
  so Node tests can `require()` it directly.

## Updating

1. Run `npm pack <pkg>@<version>` in a temporary directory outside the repo
   (do not add runtime dependencies to root `package.json`).
2. Extract the archive and replace the file in `ui/vendor/` using the same
   packaging rule noted above.
3. Replace `ui/vendor/licenses/<name>.LICENSE` with the upstream license file.
4. Update the version column in this README and run:
   - `node tools/os_packages.mjs --check`
   - `node tests/third-party-web.test.mjs`
   - affected unit/browser tests (including `tests/note-files.test.mjs`,
     `tests/export.test.mjs`, `tests/cube-music.test.mjs`,
     `tests/chord-tools.test.mjs`, and `node tools/build.mjs web`).
5. For `abc2svg-1.js` and `abc2svg.ttf`, pull matching releases from
   `https://chiselapp.com/user/moinejf/repository/abc2svg` and verify
   `node tests/abc-notation.test.mjs`.
