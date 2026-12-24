# The graph

Everything STELLATE can do has a name: `track.level`, `clip.split`, `transport.from`. Together they are the graph. The Studio, the DAW page, the REPL, SPL and the tests all use it, and so can an interface that does not exist yet: a voice, a set of knobs, a phone, an assistant.

This page is for a person who makes one. The code is `ui/os`. How its files are arranged is in [its own notes](../ui/os/README.md).

## Start it

An interface loads the packages in `ui/os/packages.json`, in order, then puts in a host. `ui/script.html` does it in a browser, and `tests/headless.js` in node with no screen:

    const H = require('./tests/headless').boot(); await H.ready;
    const { S88C: C, S88: M } = window;
    C.exec('track.level', { t: 0, value: 60 });      // true
    M.song.tracks[0].level;                           // 60
    C.exec('edit.undo');

## Read it

| Call | What it gives |
| --- | --- |
| `C.graph()` | Every command, as plain data |
| `C.graph({ family: 'clip' })` | One family. `page`, `match` (words) and `screen: false` (only what runs with none) choose too |
| `C.info('track.level', { t: 2 })` | One command, for the arguments given |
| `C.describe(id, args)` | One control to draw: its kind, value, range and choices |
| `ui/spl/commands.json` | The graph written out, with nothing about the song that is open |

`C.graph({ now: false })` leaves out what depends on the moment.

What a command tells of itself:

| Field | |
| --- | --- |
| `id`, `family`, `page` | Its name, the part before the first point, and where it belongs. `global` is everywhere |
| `kind` | `action`, `toggle`, `number`, `choice`, `text`, or `ask` (it asks for a line of text) |
| `label`, `tip`, `icon`, `keys` | How to show it |
| `args` | Each argument: `name`, `type`, `optional`, `tip`, and what is known of `min`, `max`, `step`, `unit`, `choices`, `def` |
| `args[].of` | What an index counts: `tracks`, `scenes`, `pads`. All count from 0 |
| `args[].now`, `value`, `text`, `on` | How it stands now |
| `enabled`, `why`, `needs` | Whether it can run now, and why not |
| `writes` | The places in the song it changes. None: it changes no song |
| `asks` | It asks first: `confirm` or `prompt` |
| `screen` | It needs a page, and why. All others run with no screen |
| `example` | Arguments that would do, when it must be given some. The fields above are then told for these |

The types are `int`, `num`, `bool`, `str`, `obj`, `list`, `fn` and `null`. `fn` is for a page's own menus: leave it out.

## Run it

`C.exec(id, args, options)` checks the arguments and runs the command. It gives `false` if the command could not run, `'asked'` if it is waiting for an answer, or a promise if it takes time. Otherwise it gives `true`, or what the command made.

| Option | |
| --- | --- |
| `at` | What to act on, for this command alone: `{ track, pattern, pad, op, section, notes }` |
| `merge` | A word shared by the many commands of one drag, so that they undo as one |
| `label` | What the undo step is called |
| `history: false` | No undo step |
| `played: true` | The song is playing itself: no undo step, and not kept in the record |
| `confirmed: true` | Do not ask again |

`C.act(id, args, value)` sets a control the way `C.describe` shows it: a choice by its place in the list.

Many commands act on what is in front. `C.front()` tells what that is, and `C.front({ track: 2 })` changes it.

`C.ran` holds the last 400 commands. Put a function in `C.watchers` to hear of each as it runs, and in `S88Doc.listeners` to hear of each change to the song.

## What you must supply

A host, `S88Host.use({ ... })`: how to say a short message, ask a question, ask for text, pick a file, hand over a file, open the microphone and go to a page. `ui/os/host/host.js` lists them. What you leave out does nothing: a question is answered no.

`go.to address="#/library/songs"` reaches every page of the Studio. Its addresses are listed at the head of `ui/routes.js`. `go.mix`, `go.notes` and the like say what is wanted, and each interface chooses the page.

An interface that has these can offer more commands:

| Put in | For |
| --- | --- |
| `S88App.barLoop` | `transport.loopBars`, `transport.loopOff` |
| `S88App.exporter` | `song.export` of sound and MIDI |
| `S88App.songFile` | `song.export` of a floppy, a score or a project |

## Where the line is

In the graph: whatever changes the song, makes a sound, records, listens, loads, makes a file, works something out, or goes to another page.

Not in it: what only changes how one interface looks. Hover, scroll, zoom, an open menu or drawer, a tab, a field half typed, a drag not let go. Another interface would have none of these, or its own.

## Add to it

A command goes in the file of `ui/os/app` that its family is in. The head of `ui/os/core/commands.js` says what one may hold. Before you add one, look for one that does nearly the same, and widen it.

- Give the act a name: `clip.split`, not `song.edit`.
- `place: 'tracks.$t.level'` says that it sets one place in the song. A page that writes there by path then runs this command.
- Say in `ui/os/app/args.js` what its arguments are, if their names do not already say.
- If it cannot run without a page, say why in `screen`.

A page changes the song with `C.exec`. For odds and ends it has `S88App.editBy(ops, label, merge)`. That looks for the commands that make the change, and runs `song.edit` when there are none.

Then run:

    npm run -s spl:index
    node tests/graph.test.mjs

## The check

`node tools/graph_check.mjs` lists every place that writes the song without a command. `--loose` lists those that run one but do not say which.

`tests/graph.test.mjs` fails when a file has more of the first than `tools/graph_exceptions.json` allows. Each file there has a reason. The list may only get shorter. The check reads the source for the known ways to write a song, so it can miss a new one.
