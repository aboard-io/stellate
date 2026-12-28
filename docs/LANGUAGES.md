# Interface words

Edit English in `ui/locales/en/*.ftl`. All files share one Fluent namespace. Keep command ids,
script addresses, saved values, preset names, genres and song titles stable. Manuals, lessons,
tutorials and scripts keep their own prose. The other language manifests use English fallback.

Use one stable id per meaning. Write the entire sentence, including punctuation, in Fluent.
Pass names as variables and counts as numbers. Use Fluent selects for plurals and states.
Document ambiguous wording and size limits above the message.

```ftl
command-track-level-label = Level
```

A command's `copyKeys` selects fields in `commands.ftl`. The registry derives ids from the
command id and reads `l` for label, `s` for short, `L` to reuse the full label, `t` for tip
and `w` for why-1. Dynamic functions call `S88L10n.t(id, args)` with a literal id.
Argument tips use `@argument-…` in the argument table. Undo uses the command label.
SPL controls use quoted `@effect-…` references. The engine seeds new unit tips in `units.ftl`.
Keep `# @path` script addresses in `tree.ftl` intact. Shared menu captions reference commands.

Use `S88L10n.el` for bound text, titles, spoken labels and placeholders. Use `t` when drawing.
Translate in the matching locale directory with the same ids, variables, terms and attributes.
Include all plural categories of that language. Preview with `node tools/l10n.mjs pseudo`.

## After a merge

Run `node tools/words-in.mjs --review` for file and line reports in `build/review/`.
`migration.tsv` lists proposed changes. Inspect `remaining.tsv` for indirect wording mixed
with keys, data and code. Run without the flag to apply the migration. Inspect the diff,
especially custom helpers, script keys, dynamic choices and interpolated fragments.

`node tools/words-out.mjs export` writes `build/review/words.json`. Edit only the text column.
`node tools/words-out.mjs import` validates the complete table before writing. Both accept
a filename after the mode. The kind is inferred. A null maximum means no known hard limit.

Rebuild derived files after migration or copy edits, then check them.

```sh
node tools/tree_words.mjs
node tools/l10n-build.mjs
node tools/later.mjs
npm run -s spl:index
node tools/cache_tags.mjs --bump
node tools/l10n.mjs check
```

The check rejects raw strings in recognized display positions and reports their locations.
Remove resolved entries from `tools/l10n-known.txt` and `tools/l10n-indirect.txt`. The latter
tracks older unused ids and calls the scanner cannot resolve. Keys and styles belong in
`tools/l10n-data.txt`. Extend the syntax checks when adding a new way of displaying words.
