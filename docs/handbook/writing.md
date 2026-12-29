# Write a guide

Put the task and its result first. Keep the explanation of a parameter beside its declaration. Explain why the reader might change it in the guide.

## Author at the source

| Source | Convention | Example |
| --- | --- | --- |
| JavaScript | JSDoc above the exported function | [MusicKit](#/music-kit) |
| TypeScript | TSDoc on the declaration, including ownership and units | [AudioKit](#/audio-kit) |
| C and C++ | Doxygen comments directly above a declaration | [C interface](#/c-wasm-api) |
| SPL | Adjacent `#` comments on a definition, including fenced examples | [Filter library](#/spl-dsp) |
| DSP-88 | An inline description beside the opcode in `Instructions.inc` | [Chip reference](#/microcode-instructions) |

The build follows aliases and star exports. A declaration comment wins over an implementation comment. The native index follows syntax, so it can show both sides of a conditional build. In Stellate, press / and search for a manual chapter. Press **Hear** or **Run** below a code example. The [standalone reader](start.md#open-stellate) shows the same code as text.

## Include a reference

Create a guide in `docs/handbook` and register its slug in `tools/handbook/build.mjs`. Put the following fence on its own, outside a list. It inserts the body of a heading and links back to its source.

~~~~markdown
```include
music-kit#miditoname
```
~~~~

Use a page ID alone to include the whole body. Run `npm run docs:test`. Missing targets, cycles and broken guide anchors fail the build. The handbook includes the existing manual and engineering notes. Rebuild the manual with `npm run manual` if you change its generated content.

## Explain behavior beside the code

Use a named passage when a rule spans several symbols. Put it in a comment next to the code that enforces the rule. Give each passage one stable name across the repository. For example, this is the shape of a JavaScript passage.

```js
// @handbook sample-time
// Measure the duration in frames at the current sample rate.
// @endhandbook
```

In a chapter, use a top-level fence to include the text and a link to its first source line.

~~~~markdown
```include
source:sample-time
```
~~~~

Use `///` in a native header, ` * ` inside a documentation block or `#` in an SPL library. Keep a passage self-contained. It may contain a table, list or runnable example. Put headings and further inclusions in the chapter. Translate the passage once in `excerpt-sample-time.json`. All chapters that include it will use the same translation.

## Put a chapter in order

Add a new engineering chapter to [Inside Stellate](contents.md) under one subject heading. Use a single link in a list item. The link text becomes the chapter name in the reader, search and `llms.txt`. The build rejects missing or repeated chapters. The player’s manual follows its own published index.

## Translate a page

Follow [the language guide](../LANGUAGES.md) for translation files, review checks and preview commands. Keep musical time, code and command IDs in their original direction.
