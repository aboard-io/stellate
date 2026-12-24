# Languages in STELLATE 88

The interface uses Mozilla Fluent. English is the source language. The other ten choices have
names, writing direction, plural categories, a numbering system and font preferences only.
Choosing one exercises layout and number formatting with English fallback.

## Writing a control

Put a complete message in the matching [product](PRODUCTS.md) file in `ui/locales/en/`.
The seven files share a namespace. Common terms live in `studio.ftl`. Use a stable id that
describes the place and purpose, even if the wording changes. Leave a comment immediately above
a message when a musician uses a word in a special way.

```ftl
# Zoom until the current song or the entire map fits on screen.
app-fit-button = Fit
    .aria-label = Fit view
    .title = Fit song or everything (0)

daw-pattern-notes = { $count ->
    [one] One note
   *[other] { $count } notes
    }
```

```js
const msg = window.S88L10n.t;
const caption = msg('daw-pattern-notes', { count: pattern.notes.length });
window.S88L10n.el(button, 'app-fit-button');
```

Use literal ids and an object literal with named arguments so the checker can see both. Pass
numbers as numbers to plural rules. Use a select for state or grammatical variants. Keep the
entire sentence, punctuation and word order in Fluent. Use terms such as `{ -brand }` and
`{ -bpm }`. Give a translator the meaning of arguments and any space constraints.

Use `el` to bind an existing node. A message value replaces its text. Omit the value on an icon
button or input to preserve children. Only `.aria-label`, `.title` and `.placeholder` are applied.
Text is never interpreted as HTML. Bindings update on language changes. Use `t` at paint time for
canvas, menus and rebuilt controls. For a fixed table, `S88L10n.table(() => [...])` refreshes its
contents in place. Keep identifiers, sort keys and saved values independent of display text.
Register a repaint with `onChange` and call the returned function when the view closes.

Use `S88L10n.number(n)`, `date(date)`, `list(strings)` or `unit(n, 'second')` for display.
All four accept Intl options last. Keep machine units, decimal syntax and stored numbers stable.
Command names, SPL tokens and preset names remain unchanged. For command help, follow
`transport.toggle` in `ui/browse.js`. Add a pair of functions to `commandText` under the original
command id. Return a Fluent message from each of `label` and `doc`. The library can then display
localized help and still search and execute the same command.

## Translating and adding a language

1. Start with one English product file. Create the matching filename in the target directory.
   Copy only entries you are translating. Keep the ids, variables, attributes and references.
   Supply referenced terms and messages too. Translate whole variants freely, including word order.
   Keep a default variant marked with `*`. Use the target language's plural categories.
2. To add another language, create `ui/locales/<BCP-47 tag>/manifest.json`. Follow an existing
   manifest. Use the language's own name, `ltr` or `rtl`, and the cardinal categories returned by
   `new Intl.PluralRules(tag).resolvedOptions().pluralCategories`. Choose a numbering system and
   locally available fonts with all needed glyphs. Update the expected locales in the Node test.
   Matching currently supports one choice per base language. All Chinese tags select zh-Hans.
3. Run `node tools/l10n-build.mjs` and include the generated catalog with the source changes.
   This copies the installed Apache-2.0 Fluent bundle into `ui/lib/l10n/` and packs the manifests
   and FTL as one additional classic script. Keep the license beside the bundle. Never edit the
   generated files by hand. No fetch or development bundler is needed to look up English.
4. Run `node tools/l10n.mjs check` and
   `perl -e 'alarm 90; exec @ARGV' node tests/l10n.test.mjs`. Once translations start, update the
   test that verifies the ten directories are empty of FTL. Ask a native reader to check the controls
   at narrow and wide widths and with a screen reader.

The page and native web view load `fluent.js`, `catalog.js`, `index.js`, then `ui/music-labels.js`.
Rooms share the parent's runtime. In Node use `import L from './ui/lib/l10n/index.js'` or
`require('./ui/lib/l10n/index.js')`. For a text build call `L.setLang(code, false)` before rendering.
The Song menu saves the selection in `s88.lang`. On startup a preview query overrides the saved
choice, then the browser's language list and finally English are tried. A missing or broken pattern
falls back to the English pattern, with English plural rules. If both fail, its id remains visible.
Inspect `S88L10n.missing` for counts by language, id and optional attribute.

## Layout review

Run `node tools/l10n.mjs pseudo` to write two FTL previews in `build/l10n/`. Open the page with
`?lang=en-XA` for longer accented words or `?lang=ar-XB` for a right-to-left stress test. The page
applies the same transformation directly to Fluent text, leaving arguments and selectors intact.
Look for unaccented labels, clipped tooltips, overlapping buttons and stale menus after switching.

- Arabic and Urdu mirror the controls. Time, piano rolls, meter grids, waveforms and the playhead
  still progress left to right. Check pointer positions and arrow keys as well as the picture.
  Keep Fluent's Unicode isolation marks around inserted names, keys and numbers.
- Arabic uses Arabic-Indic digits in Intl output. Urdu uses Latin digits, Bengali uses Bengali
  digits. Review those choices with readers. An English fallback can still show English digits.
- Hindi and Bengali need room above and below the line. Urdu Nastaliq can descend much further.
  Allow wrapping and test buttons, inputs and canvas separately. Font stacks depend on fonts
  installed on the device.
- Note naming is a separate preference. C D E, solfège and German B/H are musical conventions.
  Keep pitches, tuning offsets and cyclic meter groups intact when changing interface language.

## Extraction and remaining work

`node tools/l10n.mjs extract` lists the file, line, proposed id and raw text. The Oxc parser in
Rolldown reads JavaScript syntax trees, including inline scripts. A tokenizer handles HTML text
and attributes. The scan looks for text reaching known controls, assignments, notifications,
lesson tables and likely prose. Review each candidate. Some are preset references, default song
data, internal edit names or diagnostics. Computed labels, custom helpers, English rewrites in
lessons, canvas strings and text inside data files can escape the scan. A zero means no matches.

Delete the corresponding occurrence from `tools/l10n-known.txt` as you move a string. The checker
compares occurrences per file, ignoring line numbers. It rejects new text, stale exceptions,
missing or unused English entries, argument mismatches and stale generated files. Where a committed
list exists it also rejects additions to that list. Keep improving the scanner as controls change.

Excluded from this pass are `ui/video*`, `ui/vse88*`, `ui/atlas*`, `ui/lib/atlas/`, `ui/spl/`,
`tests/spl*` and the older pixel interface in `ui/os/` and `ui/kit/`. The scan skips all of
`ui/os/` and reads only plain, controls, cube, fx-measure and model-pictures in `ui/kit/`.
Vendor code, the generated engine and the localization runtime are skipped. The Studio's
`ui/daw-video.js` is part of the DAW pass. No kit or OS sources were edited.

## Coverage

Initial snapshot from `node tools/l10n.mjs coverage`. Paths are relative to `ui/`. Found counts
display sites, including repeated uses. Fluent counts calls and Raw counts review candidates.
Files with no matches are omitted. Run the command again for current counts.

| File | Found | Fluent | Raw |
| --- | ---: | ---: | ---: |
| browse.js | 17 | 2 | 15 |
| buchla-100.js | 9 | 0 | 9 |
| console.js | 15 | 0 | 15 |
| daw-clips.js | 10 | 10 | 0 |
| daw-files.js | 58 | 57 | 1 |
| daw-freeform.js | 63 | 60 | 3 |
| daw-grid.js | 4 | 4 | 0 |
| daw-mixing.js | 59 | 59 | 0 |
| daw-moves.js | 35 | 33 | 2 |
| daw-moving.js | 105 | 97 | 8 |
| daw-notes.js | 96 | 94 | 2 |
| daw-parts.js | 70 | 70 | 0 |
| daw-playing.js | 62 | 62 | 0 |
| daw-plugins.js | 27 | 27 | 0 |
| daw-rows.js | 109 | 109 | 0 |
| daw-settings.js | 10 | 10 | 0 |
| daw-video.js | 123 | 123 | 0 |
| daw-voice.js | 57 | 57 | 0 |
| daw-writing.js | 313 | 313 | 0 |
| daw.html | 5 | 3 | 2 |
| daw.js | 299 | 283 | 16 |
| doc-cells-plane.js | 7 | 0 | 7 |
| doc-views.js | 9 | 0 | 9 |
| drone-lab.js | 68 | 0 | 68 |
| drone-machine.js | 1 | 0 | 1 |
| drone-voices.js | 2 | 0 | 2 |
| export-page.js | 8 | 0 | 8 |
| finder.js | 56 | 56 | 0 |
| generators/bassline-styles.js | 88 | 0 | 88 |
| generators/beat.js | 22 | 0 | 22 |
| generators/company.js | 6 | 0 | 6 |
| generators/comping-styles.js | 88 | 0 | 88 |
| generators/flow.js | 11 | 0 | 11 |
| genre-book.js | 1 | 0 | 1 |
| genre-qualities.js | 6 | 0 | 6 |
| genre-spl.js | 8 | 0 | 8 |
| home.js | 17 | 0 | 17 |
| hw-controls.js | 7 | 0 | 7 |
| index.html | 4 | 3 | 1 |
| kernel.js | 1 | 0 | 1 |
| kit/controls.js | 2 | 0 | 2 |
| kit/model-pictures.js | 11 | 0 | 11 |
| kit/plain.js | 1 | 0 | 1 |
| learn-engine.js | 74 | 0 | 74 |
| lesson-room.js | 17 | 0 | 17 |
| lesson-views-decks.js | 38 | 0 | 38 |
| lesson-views-notes.js | 52 | 0 | 52 |
| lesson-views-rack.js | 40 | 0 | 40 |
| lesson-views.js | 12 | 0 | 12 |
| lib/audio-visuals/demo.html | 14 | 0 | 14 |
| lib/index.html | 50 | 0 | 50 |
| lib/music/demo.html | 15 | 0 | 15 |
| lib/ops/demo.html | 20 | 0 | 20 |
| lib/plain/demo.html | 35 | 0 | 35 |
| lib/surface/demo.html | 4 | 0 | 4 |
| life-lab.js | 9 | 0 | 9 |
| loop-studio.js | 128 | 0 | 128 |
| midi-knobs.js | 8 | 0 | 8 |
| model-d-dsp.js | 12 | 0 | 12 |
| model-d.js | 10 | 0 | 10 |
| model-kit.js | 4 | 0 | 4 |
| model.js | 179 | 0 | 179 |
| music-labels.js | 22 | 21 | 1 |
| n9-pack.js | 7 | 0 | 7 |
| note-files.js | 12 | 0 | 12 |
| optical-labs.js | 18 | 0 | 18 |
| picture-page.js | 6 | 0 | 6 |
| rack-case.js | 6 | 0 | 6 |
| rack-cube.js | 2 | 0 | 2 |
| rack-matrix.js | 3 | 0 | 3 |
| rack-studio.js | 22 | 0 | 22 |
| repl-engine.js | 127 | 0 | 127 |
| room-compose.js | 145 | 143 | 2 |
| room-decks.js | 51 | 49 | 2 |
| room-export.js | 96 | 96 | 0 |
| room-face.js | 25 | 25 | 0 |
| room-first.js | 104 | 81 | 23 |
| room-harmony.js | 72 | 72 | 0 |
| room-host.js | 14 | 8 | 6 |
| room-io.js | 97 | 83 | 14 |
| room-learn.js | 256 | 242 | 14 |
| room-neuron.js | 196 | 195 | 1 |
| room-notation.js | 92 | 92 | 0 |
| room-recording.js | 145 | 141 | 4 |
| room-score.js | 33 | 33 | 0 |
| room-script.js | 95 | 94 | 1 |
| room-sight.js | 67 | 65 | 2 |
| room-tuning.js | 44 | 41 | 3 |
| room.html | 4 | 2 | 2 |
| rooms.js | 19 | 18 | 1 |
| scope-engine.js | 6 | 0 | 6 |
| script.html | 1 | 0 | 1 |
| song-automation.js | 21 | 0 | 21 |
| sound-kinds.js | 7 | 0 | 7 |
| sound-workshops.js | 30 | 0 | 30 |
| stellate-85.js | 58 | 0 | 58 |
| stellate.js | 4 | 0 | 4 |
| studio-components.js | 30 | 0 | 30 |
| studio-labs.js | 157 | 0 | 157 |
| studio-runner.js | 10 | 0 | 10 |
| surface-folders.js | 24 | 24 | 0 |
| surface-land.js | 41 | 41 | 0 |
| surface-map.js | 122 | 122 | 0 |
| surface-near.js | 31 | 31 | 0 |
| surface.js | 61 | 61 | 0 |
| synthbook-pages.js | 281 | 0 | 281 |
| synthbook.js | 2 | 0 | 2 |
| sys-modules.js | 53 | 0 | 53 |
| takes.js | 2 | 0 | 2 |
| tape-mountain.js | 72 | 0 | 72 |
| tape-table.js | 124 | 0 | 124 |
| tutorial.js | 12 | 0 | 12 |
| tutorials/card.js | 26 | 0 | 26 |
| wb-ide.js | 102 | 0 | 102 |
| west-distributor-dsp.js | 5 | 0 | 5 |
| west-distributor.js | 5 | 0 | 5 |
| Total | 5758 | 3312 | 2446 |
