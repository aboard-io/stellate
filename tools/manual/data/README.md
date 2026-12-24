# The sentences of the reference

`tools/manual/ref.mjs` writes `ui/docs/ref/*.md` from the program and from the files here. The program gives names, types,
ranges and defaults. These files give what a program cannot: what a thing is for. [The standard](../../../docs/MANUAL-STANDARD.md) sets the wording.

See what is known of a page's items, then write its file, then check the page:

    node tools/manual/coverage.mjs --sheet cmd-note        what the program says: tips, arguments, ranges, source, the example found
    node tools/manual/try.mjs 'track.select t=2\nnote.add notes=[{s: 0, n: 60, l: 4, v: 100}]'    run a script from an empty song
    node tools/manual/ref.mjs --only cmd-note              write that page and list what is wrong with it

A page is done when the last line says 0 missing, 0 not there, 0 broken, 0 against the standard. Read the page then.

## Commands: `commands/PAGE.json`, the page `cmd-PAGE`

    {
     "about": "The definition paragraph of the page, one to three sentences.",
     "intro": "Markdown under it: what these commands share, how tracks and slots are counted, and so on.",
     "guide": ["notes", "rhythm#a-section"],
     "args": { "t": "The track, counted from 0. Without it, the command acts on the selected track." },
     "commands": {
      "note.add": {
       "about": "Adds notes to the pattern of the selected track.",
       "args": { "notes": "The notes: a list of maps with `s`, `n`, `l` and `v`." },
       "ranges": { "notes": "1 or more notes" }, "units": { "value": "BPM" },
       "needs": "a selected pattern", "changes": "the pattern's list of notes",
       "errors": "`note.add REFUSED` when the pattern is full. Remove notes first",
       "notes": "A thing that surprises people.",
       "example": "track.select t=2\nnote.add notes=[{s: 0, n: 60, l: 4, v: 100}]",
       "see": ["note.remove", "notes"]
      }
     }
    }

- `args` of the page serves every command on it, and a command's own `args` comes before it.
- `example` replaces the one the tool found. Replace one that is odd, long or shows nothing. The last line is the command itself.
- `why` in place of an example says why there is none: it needs a microphone, a file, a finger on the screen. Use it only when
  you have tried and the command cannot run without a screen.
- `see` names commands, functions, `library:function`, or chapters. Without it the neighbours are listed.
- Only `about` and the arguments are needed. Leave out a field that has nothing to say.

## Libraries: `libraries/NAME.json`, the page `lib-NAME`

    {
     "about": "...", "intro": "...", "guide": ["chords"],
     "functions": {
      "chord": {
       "about": "Returns the notes of a chord.",
       "params": { "root": "(number or string) The root, as a key number or a name", "name": "(string) A chord quality" },
       "returns": "a list of key numbers, lowest first",
       "errors": "...", "example": "use \"theory\"\nsay chord(\"C4\", \"MAJ7\")", "see": ["theory:scale"]
      },
      "drums_house": { "row": true, "about": "A house pattern in one bar." }
     },
     "tableTitle": "The patterns", "tableIntro": "Each takes nothing and returns a map of lanes.", "tableExample": "use \"grooves\"\nsay keys(drums_house())"
    }

- A parameter starts with its type in round brackets.
- `row` puts a function in one table at the end in place of an entry of its own. Use it for a family that is all alike.
- A module that ADD MODULE offers has a line `# @module TITLE` over its `def`. The comment above that line is its sentence, so correct it there.
  Its jacks and its knobs are read from one that is made (`tools/manual/modules.mjs`), and it gets an example. An `about`, an `example` or the
  `params` in the file here come before those. `"panel": {"call": "walnut(r, {})", "name": "WALNUT"}` gives the two tables to another function.
- `args.json` has the parameters that the modular libraries share, such as `()r` and `()name`. The file of a library says only the others.
- `functions.json` is the same for the functions every script has, with `"params"` in order.

## Tables: `tables/NAME.json`, the page `ref-NAME` or `words-NAME`

    { "about": "...", "intro": "...", "guide": ["filters"], "example": "...", "params": { "MIX": "for every item that has it" },
      "items": { "LOW 12": { "about": "...", "params": { "RATE": "..." }, "units": { "RATE": "Hz" }, "example": "...", "see": [], "notes": "" } } }

## The rest

`repl.json` is `{about, intro, guide, commands: {word: sentence}}`. `keys.json` is `{about, intro, guide, groups: [{title, about, keys: [[key, what it does]]}]}`.
`controls.json` is `{about, intro, guide, screens: [NAME, ...]}`, and each screen of the window is `controls/NAME.json`:

    { "title": "The drawer", "about": "...", "address": "#t1.sound", "do": ["click:Mix"], "in": ".dock .body",
      "shares": ["limits"], "skip": ["/^More of /"], "controls": [{ "part": "...", "name": "...", "range": "...", "about": "...", "on": "/^Menu for /", "sometimes": true }] }

`address` and `do` bring the screen up (the actions of `tools/manual/drive.mjs`), and `in` is the part of the page that is read. `about` is one
plain sentence. `on` is what the screen calls the control, when that is not its name. `sometimes` marks one that depends on the song. `shares`
names the lists whose controls this screen has too, so each control is written once. `skip` names the controls that the list leaves out on
purpose, such as the keys of the piano and the knobs of one kind of sound. `node tools/manual/screens.mjs NAME` (Playwright by NODE_PATH)
opens the screen and lists what is on it and not in the file, and the other way round. `--read` prints everything it finds, to write from.
`explained.json` lists what is left out on purpose: `[{kind, match, why}]`. `examples.json` and `results.json` are written by the tools.
