# The command map

Everything STELLATE can do has a name: `track.level`, `clip.split`, `transport.from`. Together they are the map. The Studio, the DAW page, the REPL, SPL and the tests all use it, and so can an interface that does not exist yet: a voice, a set of knobs, a phone, an assistant.

This page is for a person who makes one. The code is `ui/os`. How its files are arranged is in [its own notes](../ui/os/README.md).

Use `C.map()` to read the map. Existing callers can still use `C.graph()`. See [goals, plans and paths](CREATIVE-GOALS.md#goal-plan-map-and-path) for guidance and rehearsals.

## Read it as an outline

Run `node tools/command-outline.mjs` to write a searchable, offline `build/Stellate-map.html` and a nested `build/Stellate-map.md`. The command branches follow the menu paths in `ui/spl/commands.json`. Regenerate that index with `npm run -s spl:index` after changing commands. A link such as `Stellate-map.html#section.transition` opens its ancestors. The extra branches enumerate the runtime's insert parameters, transition modes and transformation tiles. Each is a possible argument to a command. The active song determines which commands can run.

In Genre Studio, **Command map** projects the current recipe. Each editable entry keeps its placement key, so two notes or players using the same command remain distinct. Audition a take to add branches for the changes performed on each player and section. Search for `insert.param` or `voice.effort` to see the relevant controls and calls together.

- Run `node tools/rehearse.mjs genre-score` to edit a played bar, move a section and check the compiled song. The outline indexes sections, players and bars from the audition. Call `studio.expand(key)` for the commands on a branch, then `studio.run(placement.key, values)`. Re-read after edits.
- `design.genre.event` addresses a player by source section, played section, repeat, seat and bar. Positions start at zero. An edit writes that bar into `writtenBars` after the performance variations. A section edit applies across its repeats. Resetting the written bar restores generation. The production trace remains a record of the commands that ran.
- A recipe keeps `actions` by player and lab. At compile time, `genreRun` resolves the player to a track and the lab to an insert slot, then applies allowed command reducers to the new song. It leaves out absent players. The console preserves addressed slots.
- The outgoing transition belongs to the last arrangement section made from a form section. Wet curves use the mix value after preset and parameter edits.
- `song.band.performed` records the applied calls. The outline also reports the melody transform steps from the tile evaluator. The trace covers this layer of production. The band still generates the underlying notes, cast and arrangement.
- Run `node tools/rehearse.mjs genre-performance` to check the outline against the live placements and the automation against the engine. For a worked example, `node tools/compose/rehearse-genre-performance.mjs --outline` writes `build/Afrobeats-map.md`.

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
| `C.map()` | Every command, as plain data |
| `C.map({ family: 'clip' })` | One family. `page`, `match` (words) and `screen: false` (only what runs with none) choose too |
| `C.info('track.level', { t: 2 })` | One command, for the arguments given |
| `C.describe(id, args)` | One control to draw: its kind, value, range and choices |
| `ui/spl/commands.json` | The map written out, with nothing about the song that is open |

`C.map({ now: false })` leaves out what depends on the moment.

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
| `menu` | Its place in the menu tree (below) |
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

Many commands act on what is in front. `C.front()` tells what that is, and `C.front({ track: 2 })` changes it. It takes `track`, `pattern`, `pad`, `op`, `section`, `notes`, `clip`, `comp`, `strip` and `slot` (the mixer's channel and its effect), `cell` (the clip under work) and `stop` (the bar that play begins at). A page sets them here and nowhere else.

`C.ran` holds the last 400 commands. Put a function in `C.watchers` to hear of each as it runs, and in `S88Doc.listeners` to hear of each change to the song.

## Record edits as SPL

Choose a track and any notes you mean to edit. Press Record beside the library search,
make the edits, then press Stop and name the script. It opens in Script. There you can
change the answers, choose another track and run it. Undo takes back the whole run.
Use Keep as yours to save changes. More lets you give it a key or throw it away.

The same commands work at the prompt.

    macro.start
    track.level track=here.track value=60
    macro.stop name="Softer"
    macro.run name="Softer" values={level1: 40}
    macro.key name="Softer" key="L"

Control and Shift with L runs the saved text with its defaults. Give an empty key to clear it.
Use `macro.cancel` to keep the edits without saving a script. `macro.edit` takes a name
and the SPL text. `macro.remove` takes the name.

`here.track`, `here.notes` and `here.section` give the current track, chosen note indices and
section. `here.tracks["BASS"]` finds a track by name. The name must be unique.
`here.trackIds` lists the open document's track identities in order. A script can save
`let chosen = here.trackIds[here.track]` and find the same track after a move with
`index(here.trackIds, chosen)`. These numbers are local to one document.
`C.heard(f, true)` includes the selection before each command as `front`, the tracks'
identities, names and insert counts at that point as `tracks`, and the last
operation it recorded as `step`. The same operation comes back to document listeners
on Undo and Redo, even after several edits have become one step.

## Make a menu, and controls for any hands

`S88Menu` lists commands by path. Try `Track > Sound > Filter > Filter type`. A page, the REPL's `help`, a menu on a small screen and a plug-in's parameters can all read it. It has no drawing in it.

    const N = window.S88Menu;
    N.list('Track > Sound');                                          // rows: the places under it, then what is there
    const c = N.controls('Track 2 > Sound', { knobs: 4, pads: 8 });   // c.knobs, c.pads, c.page of c.pages
    N.set(c.knobs[0], 90);                                            // by the command that does it, so it undoes

`controls` takes any number of knobs and pads, and a `page`. It only looks: the song is not changed. What matters most comes first, so four knobs show the first four and eight the first eight. The others are on the next pages.

A number in a path says which of a list, from 1: `Layer 2`. Without one it is what is in front. `at` says it as data, from 0: `{ track: 1, op: 0, lfo: 2 }`.

What a control tells of itself:

| Field | |
| --- | --- |
| `path`, `name`, `short` | Its place, its name, and a name of at most 8 characters that no other there has |
| `control` | What kind it is (below) |
| `value`, `text` | How it stands, and that as at most 10 characters |
| `min`, `max`, `step`, `unit`, `def`, `curve` | For one that is turned. `curve: 'cube'` is finer at the bottom: `S88Settings.valueAt` and `placeAt` turn a knob's place into a value and back |
| `choices`, `values` | For one that is chosen: the words, and what to set for each. No `values`: set its place in the list |
| `count`, `value` | For a row of steps: how many, and each |
| `x`, `y` | For a pad: its two ranges. Set both, as `[x, y]` |
| `song`, `command`, `args`, `sets` | The place in the song, or the command and which argument it sets |
| `enabled`, `why`, `wants` | Whether it can be used now, why not, and what it must still be told |

| Kind | Goes on |
| --- | --- |
| `turned`, `chosen`, `switched` | A knob |
| `pressed`, `played`, `steps`, `pad` | Pads. `played` is a note with pressure, `steps` a row, `pad` a place in two directions |
| `typed`, `drawn` | Neither: text, or a table. `controls` lists their paths in `rest` |

What is where:

| To change | Edit |
| --- | --- |
| A setting's name, its group, its order, its choices | `ui/os/doc/settings.js`. The DAW page reads the same |
| Where a part of the song or a family of commands is, and what comes first at a place | `ui/os/core/menu.js` |
| Where your own package's commands are | `S88Menu.home({ lab: 'Labs' })` |

A new setting is in the tree by itself. A new family of commands must be given a place: `tests/graph.test.mjs` fails until it is.

## What you must supply

A host, `S88Host.use({ ... })`: how to say a short message, ask a question, ask for text, pick a file, hand over a file, open the microphone and go to a page. `ui/os/host/host.js` lists them. What you leave out does nothing: a question is answered no.

`go.to address="#map/songs"` reaches every place on the page ([addresses](ARCHITECTURE.md#addresses)). `go.mix`, `go.notes` and the like say what is wanted, and each interface chooses the page.

`go.back` closes what is open or goes out one, `go.all` and `go.zoom` go further and nearer, `go.where` tells what is in front, and `go.places text="filter"` gives the addresses of the song's own places.

The library is the same for every interface:

    const r = await C.exec('library.find', { text: 'marimba', shelf: 'sounds' });   // { n, items: [{ id, name, address, hear, use, open, ... }] }
    await C.exec('library.hear', { id: r.items[0].id });                            // the song is left as it is
    await C.exec('library.use', { id: r.items[0].id, t: 2 });

With no page, `library.find` looks through the sounds, effects and parts, and `library.use` puts on the presets among them.

An interface that has these can offer more commands:

| Put in | For |
| --- | --- |
| `S88App.shelves` | `library.hear`, `library.forget`, and all of the library for `library.find` and `library.use` |
| `S88App.nav` | `go.map`, `go.song`, `go.back`, `go.all`, `go.zoom`, `go.places`, `go.where` |
| `S88App.barLoop` | `transport.loopBars`, `transport.loopOff` |
| `S88App.exporter` | `song.export` of sound and MIDI |
| `S88App.songFile` | `song.export` of a floppy, a score or a project |

## Where the line is

In the map: whatever changes the song, makes a sound, records, listens, loads, makes a file, works something out, or goes to another page.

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

`--acts` lists what a page does to the machine by itself: a note sounded, the transport moved, a file kept, a list of changes it worked out.

`--calls` lists the functions of the app (`S88App`) and the engine (`S88`) that a page calls and that `tools/graph_reads.json` does not name. That file has three parts:

- `asks`: a function that only answers. It changes nothing and sounds nothing.
- `told`: the few that do something, each with why no command is missing.
- `machine`: the files that are the engine, or the hands of a command, and no page.

`--doors` lists what a page opens by itself: the browser's sound, its store, a microphone, the clipboard, a file. `tools/graph_doors.json` says which file may, how often and why. Most keep how one page looks.

`tests/graph.test.mjs` fails on any of these, and on a name or a door that is allowed and no longer there. It fails too when a command asks the host for something that no host has. When it does, give the act a command. Do not add a name to `asks` without reading what the function does. The check reads the source for the known ways, so it can miss a new one.

## The rules

What is always so, whichever command was run, is written as data in `tests/rules`. A rule has an id, a sentence, a check, and at least one case that breaks it, so a rule that cannot fail is found.

| File | About |
| --- | --- |
| `song.js` | The song: it saves whole, nothing points at nothing, a note begins inside its pattern |
| `acts.js` | One act: it changes only what it says it writes, it keeps to its track, what it needs is enough, undo puts it all back |
| `commands.js` | How a command is written: it has words, a reason for each refusal, arguments that say their range, one meaning to a word |
| command-graph's `manners` and `undoing` | What any app owes to whoever asks |

`node tools/test.mjs graph op,env` checks the commands of those families in a few seconds, and `node tools/test.mjs graph` checks all of them in under a minute. Neither renders sound: how a thing sounds is for its own test. Both hold every command against every rule: it is tried aside, undone, redone, run again, and what it needs is followed. `RULES_SONG=kit` takes another song. A command that only tries something, such as an audition, says so with `tries`, which names the arguments that take it off again.

A random walk asks the same rules after every step, and shortens what it finds to the steps that matter: `RULES=1 KEEP=1 node tests/command-walk.js wired,kit 7 250` walks two songs with seed 7. When a rule finds a fault, mend the command. Loosen a rule only when its sentence is wrong.

An app on another platform keeps the same rules: they ask the engine and the song, and no page.

## Composing toward a goal

[Creative goals](CREATIVE-GOALS.md) describes goal-specific command documentation, traversal, control layout and the club rehearsal.
