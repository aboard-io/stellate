# Languages in STELLATE 88

The interface uses Mozilla Fluent. English is the source language. The other ten choices have
names, writing direction, plural categories, a numbering system and font preferences only.
Choosing one exercises layout and number formatting with English fallback.

## Writing a control

Put a complete message in the matching [product](PRODUCTS.md) file in `ui/locales/en/`.
The seven files share a namespace. Common terms live in `studio.ftl`. Use a stable id that
describes the place and purpose, even if the wording changes. One id has one sense: Playing as the
name of a place and Playing as a state are two messages.

Leave a comment immediately above a message when its word can be read two ways. The checker asks for
one on a message of one or two words with note, key, bar, voice, track, scale, part, rest, take,
head or pad in it. The top of each file says what these words mean in general.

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

Use literal ids and an object literal with named arguments so the checker can see both. An id may
come from a choice or a table in the same file (`msg(NAMES[id])`), where each id stands whole: the
checker follows those and checks every one. Never put an id together (`msg('weather-' + id)`). The
checker cannot follow that, and a plug-in's page, which carries only the messages its scripts name,
would lack the words. Pass
numbers as numbers to plural rules. Use a select for state or grammatical variants. Keep the
entire sentence, punctuation and word order in Fluent. Use terms such as `{ -brand }` and
`{ -bpm }`. Give a translator the meaning of arguments and any space constraints.

Use `el` to bind an existing node. A message value replaces its text. Omit the value on an icon
button or input to preserve children. Only `.aria-label`, `.title` and `.placeholder` are applied.
Text is never interpreted as HTML. Bindings update on language changes. Use `t` at paint time for
canvas, menus and rebuilt controls. For a fixed table, `S88L10n.table(() => [...])` refreshes its
contents in place. Keep identifiers, sort keys and saved values independent of display text.
Register a repaint with `onChange` and call the returned function when the view closes.

For a number with a unit use `S88Units` (`ui/music-labels.js`): `number`, `percent`, `db`, `hz`, `ms`,
`seconds`, `bpm`, `cents`, `semitones`, `degrees`, `metres`, `bytes`, `pan` and `year`. Never join a
unit to a number, or two pieces of a sentence, in JavaScript. `S88L10n.number(n)`, `date(date)`,
`list(strings)` and `unit(n, 'second')` are under them and accept Intl options last. Keep machine units, decimal syntax and stored numbers stable.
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
3. Run `node tools/l10n-build.mjs` and include the generated files with the source changes.
   It copies the installed Apache-2.0 Fluent bundle into `ui/lib/l10n/`, writes what is known of each
   language to `catalog.js`, and the words of each to a file of its own, `catalog-<tag>.js`. The page
   loads English at the start and another language when it is chosen (`await S88L10n.ready()`). Keep
   the license beside the bundle. Never edit the generated files by hand.
4. Run `node tools/l10n.mjs check` and
   `perl -e 'alarm 90; exec @ARGV' node tests/l10n.test.mjs`. Once translations start, update the
   test that verifies the ten directories are empty of FTL. Ask a native reader to check the controls
   at narrow and wide widths and with a screen reader.

The page and native web view load `fluent.js`, `catalog.js`, `catalog-en.js`, `index.js`, then `ui/music-labels.js`.
Rooms share the parent's runtime. In Node use `import L from './ui/lib/l10n/index.js'` or
`require('./ui/lib/l10n/index.js')`. For a text build call `L.setLang(code, false)` before rendering.
The Song menu saves the selection in `s88.lang`. On startup a preview query overrides the saved
choice, then the browser's language list and finally English are tried. A missing or broken pattern
falls back to the English pattern, with English plural rules and the digits of the page's language. If
both fail, its id remains visible. With no words at all the page still starts, and a control says its id
as words.
Inspect `S88L10n.missing` for counts by language, id and optional attribute.

## App Builder

The palette and starter tables refresh when the language changes. Opening a starter copies
its current labels into editable SPL. Existing drafts keep their text. Starter state and sung words
stay the same in every language. Leave missing labels, names and titles empty. Resolve their
captions when drawing the control and keep them out of the saved SPL. The preview song and
export manifest use the app ID when a title is required. Translate choice captions
in the builder and keep the underlying option values and preset names stable. The generated
brief includes SPL syntax in backticks. Keep that syntax intact.

## Layout review

Run `node tools/l10n.mjs pseudo` to write two FTL previews in `build/l10n/`. Open the page with
`?lang=en-XA` for longer accented words or `?lang=ar-XB` for a right-to-left stress test. The page
applies the same transformation directly to Fluent text, leaving arguments and selectors intact.
Look for unaccented labels, clipped tooltips, overlapping buttons and stale menus after switching.

- Arabic and Urdu mirror the controls. Time, piano rolls, meter grids, waveforms and the playhead
  still progress left to right. Check pointer positions and arrow keys as well as the picture.
  In CSS write start and end (`margin-inline-start`, `text-align: start`), so the page turns by itself.
  What must not turn is listed once: controls in `ui/kit/plain.css`, rooms in `ui/rooms.css`, the plane
  in `ui/surface.css`, the editor in `ui/daw.css`. Add a new timeline, keyboard or staff there.
  Keep Fluent's Unicode isolation marks around inserted names, keys and numbers.
- Arabic uses Arabic-Indic digits in Intl output. Urdu uses Latin digits, Bengali uses Bengali
  digits. Review those choices with readers.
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

In the page's own files (`daw*`, `surface*`, `room*`, the finder and the start page) every text is read,
wherever it stands. What there is not to be translated, such as names, keys and pieces of style, is in
`tools/l10n-data.txt`. `tools/l10n-known.txt` documents the developer pages, internal errors, and engine data the scanner recognizes.

The raw text allowance in `tools/l10n-known.txt` is zero. The checker
compares occurrences per file, ignoring line numbers. It rejects new text, stale exceptions,
missing or unused English entries, argument mismatches and stale generated files. Where a committed
list exists it also rejects additions to that list. In a translation it checks the ids, arguments and
attributes against English, and that every plural of the language is there. Keep improving the scanner as controls change.

Excluded from this pass are `ui/video*`, `ui/vse88*`, `ui/atlas*`, `ui/lib/atlas/`, `ui/spl/`,
`tests/spl*` and the older pixel interface in `ui/os/` and `ui/kit/`. The scan skips all of
`ui/os/` and reads plain, controls, cube, fx-measure, model-pictures, and spl-builder in `ui/kit/`. It also reads the standalone App Builder page, `apps/app-builder/main.mjs` and `kits/spl-kit/builder.mjs`.
The six developer demos are excluded by exact path in `tools/l10n-scan.mjs` because they illustrate
library APIs outside the app. They are `ui/lib/index.html`, `ui/lib/audio-visuals/demo.html`,
`ui/lib/music/demo.html`, `ui/lib/ops/demo.html`, `ui/lib/plain/demo.html` and `ui/lib/surface/demo.html`.
A message
that one of the skipped files names counts as used.
Vendor code, the generated engine and the localization runtime are skipped. The Studio's
`ui/daw-video.js` and the video editor `ui/room-video.js` are in the pass. What their lists show from
the library stays as the library has it: names of films, shelves, effects, wipes, their controls and presets.

## Coverage

`node tools/l10n.mjs coverage` counts, for each file, the texts found, the Fluent calls and the raw texts.
Use the report to distinguish data from interface text. Check setting names, command tips and library pages separately.

## Translate the SDK handbook

The reader shares Stellate’s locale tags, fonts and writing directions from `ui/locales/<tag>/manifest.json`. It builds one language at a time. The reader uses Fluent for buttons and labels. Prose stays in Markdown so translators can move a link or an inline code span within a complete sentence. English supplies any missing text.

1. Run `npm ci` and `npm run docs:build`. Find the page ID in `build/handbook/index.json`. Its translation template is `build/handbook/messages/<id>.json`. This works for generated references, engineering notes and manual chapters as well as guides.
2. Copy the entries you want into `docs/handbook/locales/<tag>/<id>.json`. Keep the keys and the exact English `source`. Put the translation in `translation`. Preserve heading levels, table columns, inline code, musical notation, identifiers and link destinations. Standalone code fences stay in the source. Translate an included passage on its original page so every guide uses the same wording.
3. For navigation, translate complete messages from `docs/handbook/locales/en/reader.ftl` into the matching locale directory. The Arabic reader and its partial quickstart show how to preview a translation in progress.
4. Run `npm run docs:build -- --locale ar`, substituting your tag, then `npm run docs:serve`. Check the pages on a phone, search in the target language and read code from left to right. Ask a fluent speaker to review terms, plural forms and the layout. The per-page counts in `build/handbook/coverage.json` show which blocks have a translation.
5. A changed source block or a removed key fails the localized build. Compare with a fresh English template and review the translation. Page IDs and heading anchors come from English. Keep section names stable when possible. Inserting or reordering paragraphs in the same section can change their numbered keys.

Run `npm run docs:build` to return to English. Generated files under `build/` stay out of Git.
