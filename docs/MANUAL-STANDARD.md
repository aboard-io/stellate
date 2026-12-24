# The manual standard

This document sets the form of the STELLATE manual: its parts, its pages, its words, its figures and its examples.
Every page a user reads follows it. The model is the printed manual that came with a professional music program in the
early 1990s: complete, plain and in order. Each feature is explained in full, and each task is a numbered list.

The standard is about clear writing. The manual describes STELLATE as it is now, and it does not pretend to come from
another time.

A program checks what a program can check. Each rule it enforces has a code in brackets, such as [step-verb].

    node tools/manual/check.mjs            every page
    node tools/manual/check.mjs notes      one page
    node tools/manual/coverage.mjs         what the manual does not cover yet

## 1. Where things are

| File | Holds |
| --- | --- |
| `ui/docs/NAME.md` | A chapter, written by hand. Its address is `#manual.NAME` |
| `ui/docs/ref/NAME.md` | A reference chapter, written by `tools/manual/ref.mjs`. Do not edit it. Its address is `#manual.NAME` too |
| `ui/docs/book.json` | The parts and the order of the chapters |
| `ui/docs/img/NAME.png` | A figure, taken by `tools/manual/figures.mjs` |
| `ui/docs/index.json`, `search.json`, `controls.json`, `libraries.json` | The contents, the search text, the entry for each control and what each library does. Made by `tools/docs_index.mjs` |
| `tools/manual/data/` | The sentences of the reference: what each command, function and setting is for |

A name does not change once it has shipped, because people keep addresses.

## 2. The parts of the set

The manual is arranged by product ([PRODUCTS.md](PRODUCTS.md)). A chapter stands under the product that owns its subject.
What every product uses comes last, in a part of its own.

| Part | Kinds of page | Holds |
| --- | --- | --- |
| Introduction | `guide`, `start`, `tutorial` | What each product is for, and how to begin |
| 1. Composer | `guide` | Genres, chords and music from rules |
| 2. Studio | `guide` | The window, notes, recording, mixing, pictures and export |
| 3. Modeler | `guide` | Sounds, models, cubes, samples and kits |
| 4. Rack | `guide` | Modules and cables |
| 5. Voice | `guide` | Words and singers |
| 6. SPL | `language`, `tutorial`, `guide` | The language, the command line, documents, tutorials and lessons |
| 7. SPL Library Reference | `reference` | What each word takes, and what it returns |
| 8. Play | `guide` | The small instruments |
| 9. Shared by All Products | `guide`, `reference`, `appendix` | The library, files, limits, tables, terms, trouble and the index |

A chapter has a number: the part, then its place in the part. Chapter 2.7 is the seventh chapter of the Studio part.
`book.json` gives the order, and the reader works the numbers out. Do not write a number in a title. Refer to a chapter
by its title, with a link.

## 3. The shape of a page

Every page starts the same way.

    # Drum kits and pads

    <!-- guide -->

    A drum kit is an instrument with eight pads. Each pad has its own sound, level and effects.

1. The title is a noun phrase, or a task as a gerund ("Recording audio"). It is in sentence case. [title]
2. The comment gives the kind of page. [kind]
3. The first paragraph says what the thing is, in at most three sentences. The first sentence is a definition. The
   contents page and the search results show this paragraph, so it has to make sense alone. [first]

A section that cannot be written yet, because the thing itself is being rebuilt, is named in a comment on a line of its
own: `<!-- to write: Editing a clip: trimming, splitting, fades -->`. The reader does not show it.
`node tools/manual/check.mjs --to-write` lists them all.

The manual describes the program as it is. It does not say how something used to work, what it was called before, or what
changed.

### 3.1 A guide page

Sections, in this order:

| Section | Holds | Needed |
| --- | --- | --- |
| `## Purpose` | What it is for, when to use it, and what to use when it does not fit | Yes [sections] |
| Sections that explain | The idea, the window and its parts, with a figure and a control table | One or more |
| Sections that tell how | Procedures. The heading is a gerund: "Adding a note" | One or more [steps] |
| `## In SPL` | The same work as a script, in cells that run | Yes, unless a script cannot do it |
| `## Notes` | Limits, exceptions and things that surprise people | If there are any |
| `## Related topics` | At least two links, each with a few words on what is there | Yes [related] |

Cells may also stand inside the explaining sections, where hearing the thing helps.

### 3.2 A tutorial page

`## What you make`, then `## Before you start`, then numbered sections in the order they are done, then
`## Where to go next`. Each section ends with something to hear or see. [sections]

### 3.3 A language page

The rule first, then a table or the grammar, then examples, then the errors it can give, then `## Related topics`. Every
rule has an example that runs. State what happens at the edges: an empty list, a number out of range, a missing value.
[sections]

### 3.4 A reference entry

A reference chapter is a list of entries in alphabetical order, or in the order of the screen. An entry has, in order:

1. The name, as the heading.
2. The syntax, in a plain block, for a command or a function.
3. What it does, in one to three sentences. The first starts with a verb in the present tense: "Adds", "Returns", "Sets".
4. A table of its arguments, parameters or settings: name, type, range, unit, default and description.
5. What it needs, what it changes and what it returns.
6. The errors it can give, and what to do about each.
7. An example that runs, and its result.
8. Related entries.

A heading of the entry that has nothing to say is left out. A tool writes these pages from the code and from
`tools/manual/data/`, so a range or a default in them is the program's own.

### 3.5 An appendix page

A definition, then tables. The glossary is one table of terms. `## Related topics` ends the page.

## 4. Procedures

A procedure is a numbered list that does one task.

    ## Adding a note

    To add a note to a pattern:

    1. Double-click the pattern on the timeline.
       The note editor opens.
    2. Click an empty place in the grid.
       A note appears. Its length is the value of **LENGTH**.
    3. Drag the right edge of the note to change its length.

- A sentence that starts with "To" and ends with a colon stands before the list. It names the task. [step-lead]
- Each step starts with a verb in the imperative, or with a short condition and then the verb: "If the track is empty,
  click **NEW**." [step-verb]
- One step is one action. Join two actions only when they are one movement, such as "Click the note and drag it". [step-one]
- The result goes on its own line under the step, indented three spaces. State a result whenever the screen or the sound
  changes in a way the reader can check. At least one step in every list has one. [step-result]
- A list has between 2 and 9 steps. Divide a longer task. [step-count]
- If there is another way, such as a key, give it after the list in one sentence.
- Someone has done the steps in the program before the page ships.

## 5. Controls

Name every control in a window. Use a table with a caption.

    Table: Controls of the reverb

    | Control | Range | Default | Function |
    | --- | --- | --- | --- |
    | **SIZE** | 0 to 127 | 64 | Sets the size of the room. |

- Give the range with its unit: "20 to 20000 Hz". A switch has the range "ON, OFF". A list gives its choices, or how many
  there are and a link to them. A button has no range: write "Button".
- The function starts with a verb in the present tense.
- Values that change often belong in the generated reference. In a guide page, link to the entry and explain the choice.
- Every table on a guide page has a caption, unless it is inside a reference entry. [caption]

## 6. Figures

- A figure shows a window, or part of one, with the parts under discussion marked with numbers.
- `tools/manual/figures/NAME.json` describes the figures of the chapter NAME: an address in the program, the part of the window, and the marks.
  `figures.mjs` takes the picture, so a figure can be taken again when the window changes. Do not add a picture by hand.
- Write `![The note editor: 1 the grid, 2 the velocity lane, 3 the tools](img/notes-editor.png)`. The words are the
  caption and also what a screen reader says, so they name each numbered part. [figure]
- The text near a figure says the same thing in words. Nobody needs the figure to follow the page.

## 7. Wording

- Write plain declarative sentences in the present tense: "The track plays", not "The track will play". [future]
- Address the reader as "you". Call the program STELLATE. Do not write "we" or "I". [person]
- Keep a sentence under 30 words. [long]
- Use one name for one thing, and use the name on the screen. The glossary holds the names.
- Write the name of a control in bold, spelled as it is on the screen: **PLAY**. The checker looks for each one in the
  program. [bold]
- Write a menu command as a path: **FILE > SAVE**.
- Write code, values that are typed and file names as code: `note.add`.
- Write a key as it is named on the key: Space, Return, Shift. Write a key combination with both names the first time:
  "Command-Z (Control-Z on Windows and Linux)".
- Do not use contractions. [contraction]
- Do not use an em dash or an en dash. Use a comma, a colon, a full stop, or "to" for a range. [dash]
- Do not praise the program. Leave out "powerful", "simply", "easy", "just", "magic" and words like them. Say what a thing
  does and let the reader judge. [hype]
- Do not use a figure of speech, a joke or a story to explain a control. Give the effect and what to listen for.
- Define a term at its first use on a page, or link it to the glossary.
- Say what is a model or a guess, and what a model leaves out.
- Do not say that STELLATE is from 1988, and do not give it a made-up history. A real date about a real machine, piece or
  record is a fact and can stay. [framing]
- Do not say that something sounds good unless a person has listened.

### 7.1 Notes and warnings

    > **Note:** A muted track still records.
    > **Tip:** Hold Shift to drag in small steps.
    > **Warning:** **DELETE** removes the song from this browser. You cannot undo it.

A warning is for lost work or a loud sound. It stands before the step it is about. [warning]

## 8. Examples in SPL

- A fence marked `spl` is a cell. The reader can run it, change it and hear it. A test runs every one.
- A cell goes on from the cells above it that it needs. The first cell that touches the song starts with `song.init`.
- A cell in a guide shows the feature of its section and little else. Set names, not numbers without meaning: `let steps = 16`.
- Say before a cell what it does. Say after it what to hear or see.
- A fence marked `spl alone` depends on nothing. Reference entries use it. It runs only when the reader presses **Hear**.
- A fence marked `result` holds what the cell above it prints or changes. The generator writes it, and a test compares it.
- A fence marked `text` holds syntax, grammar, or a line that is wrong on purpose.
- When a mistake is the subject, show the script as `text` and its message as `result`. The test runs `text wrong` fences and
  checks that they fail with that message.
- [Style](../ui/docs/spl-style.md) gives the layout of a script.

## 9. Links and addresses

- A chapter is `#manual.NAME`. A section and a cell have no address of their own on the plane.
- Link to a chapter with its file: `[Mixing](mixing.md)`, `[note.add](ref/cmd-note.md#note-add)`. From a generated page, a
  chapter is `../mixing.md`.
- Link to a place in the program with its address: `[the Export room](#room:export/in)` or `[the sound of track 3](#t3.sound)`.
- Do not write "click here" or "see above". Name the place. [here]
- A heading is unique on its page, at most 60 characters long, and without a full stop. [heading]

## 10. The reference is made, not written

`tools/manual/ref.mjs` reads the command registry, the tables in `ui/model.js`, the SPL parser and the SPL libraries. It
joins them with the sentences in `tools/manual/data/`. When a command or a setting is added to the program:

1. Run `node tools/manual/coverage.mjs`.
   It lists what has no entry, by name.
2. Add its sentence to the file in `tools/manual/data/` that the list names.
3. Run `node tools/manual/probe.mjs FAMILY` for a new command.
   It finds an example that works and keeps it.
4. Run `npm run manual`.
   The reference, the contents and the search text are written again.
5. Run `node tests/manual.test.mjs`.
   It runs every example and fails if a page is out of date or an item has no entry.

## 11. Before a page ships

1. Run `node tools/manual/check.mjs NAME`.
   It reports no errors.
2. Run `node tests/manual.test.mjs NAME`.
   Every cell on the page runs.
3. Do each procedure on the page in the program, as it is written.
4. Read the page at 390 pixels wide.
   No table or figure is cut off.
