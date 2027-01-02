---
name: sync
description: Move what an application does into command-graph, or bring an existing command Map back in step with the code, with docs and tests that fail when they drift apart. Use when the user asks to port, convert, adopt, sync or "put everything this app does into command-graph", when a Map may be out of date with the app, when asked how an app that uses command-graph should be tested, and after any change to what such an app can do.
---

# Sync

One **Map** says everything the app can do. The interface, the docs, the help and the tests are read from it. Models drift: they add a handler and forget the command, rename a command and forget the manual, and report work done from memory. So nothing here is trusted because somebody says it. It is in a file, and a test reads the file.

Beside this file: [`WRITING-TESTS.md`](WRITING-TESTS.md), and [`sync.test.js`](sync.test.js) to copy into the app. Which check to pick: [`CHECKS.md`](../rehearsal/CHECKS.md). All of them are in the installed package too, under `node_modules/command-graph/skills/`. Types: the package's `index.d.ts`, which outranks any other document.

## Which job is it?

| What you find | Do |
| --- | --- |
| no Map | **Port**, all steps |
| a Map, and no `test/sync.test.js` | steps 1, 2 and 6, then whatever the ledger shows is missing |
| a Map and a sync test | **Keep in step**, below |

Read the code as it is now, every time. What you remember of a file, and what its comments say, is not evidence.

## Port

### 1. Write the ledger

Find every way the app's state can change, and write one row for each in `docs/MAP.md`. Look for them by searching, not by recalling:

- **Hands:** click, key, pointer, drag, drop, paste, form and menu handlers, shortcuts, context menus.
- **Code:** store actions and reducers, setters, direct writes to shared objects, storage, URL and history, undo code.
- **World:** requests, sockets, timers, workers, messages from other windows, files, what is loaded at the start.
- **Other ways in:** command line, API routes, jobs, tools given to an agent, tests that call internals.

```md
| What is done | Where | State | Command, or why not |
| --- | --- | --- | --- |
| Rename a note | `src/list.js:88` | map | `notes:rename` |
| Drag to reorder | `src/list.js:140` | todo | needs `notes:move` |
| Hover highlight | `src/list.js:31` | view | changes nothing that lasts |
| Import from v1 | `src/old.js:12` | out | the owner is dropping it |
```

`map`: done by that command. `view`: it only looks. `todo`: not yet. `out`: the owner said no, and never you. Two places that do the same thing get two rows and **one** command. Show the owner the ledger before you port: it is where they see what you missed.

### 2. Hold down what it does now

Before you change a part, record what it does: run its tests, and add a few that go through the old entry points and compare whole states. If old and new differ later, you then know which one moved. Write faults that you find in the ledger, and fix them apart from the port.

### 3. Port one part at a time

Choose the part with the fewest ties. For each:

1. **State:** plain JSON, and only what lasts. What can be worked out from it is worked out. Scroll, selection and camera go in a part with `passing: true`. Loaded data is the part's first `state`.
2. **Commands:** one for each thing a *user* means (`notes:move`), and not for each setter (`notes:setIndex`). `can` and `does` are pure: no clock (use `c.now`), no chance, no requests.
3. **World:** requests go in `effects`. Return `later`, and handle both `done` and `failed` in commands marked `touch: 'inner'`. Carry a revision so that an old answer cannot overwrite new work.
4. **Undo:** give `back` for every change. **A command without it raises no error: undo passes over it and takes back an older change.** `checkup` names these.
5. **Across parts:** use `derive`, or `run` in the result. Parts do not read each other.
6. **Switch the callers:** each old handler becomes `engine.run('part:command', args)`, and the view draws from `engine.slices` when `engine.on` tells it to. Pass the same `group` through a drag so that it is one undo.
7. **Delete the old way** in the same commit. Two writers of one state is the fault this whole job is meant to end.
8. Set the rows to `map`, run the sync test, commit.

An app that must keep its own stores (a large document, a sound engine) uses `createLive`: the same Map, run over the stores that are there. A command `acts` and gives no new state. Say `outside` on each one that reaches what cannot be put back. `explore` cannot visit such an app, so write its rules as data (`rules`, with a `breaks` for each) and run them on every step of a walk (`check: true`). Do not build a second registry beside it with an adapter: two lists of commands drift apart.

### 4. Say everything that help needs

A command is not ported until it has:

- `doc`: what it does for the user, in a sentence, and `label` if that is too long for a button
- `input` with real limits (`enum`, `minimum`, `maximum`): this is what lets `explore` see everything
- a reason from `can` that says what to do, as in `'Choose a note first'` and not `'Invalid state'`
- `examples` whenever something must be given
- `needs` when another command makes it possible, `next` when something usually follows
- `words` that users say for it, `keys`, `roles`, `goes` for what only moves about, `spares` for what it does many of at once

`roles` hides a command. It does not stop anybody: the server must refuse too.

### 5. Write the tests

Read [`WRITING-TESTS.md`](WRITING-TESTS.md). In short: run `checkup`, fix each `bug`, and then give it what only this app knows (`always`, `trace` with `node`, `goals`, `answers`, `words`). Write rules and not scripts, and see each rule fail once.

### 6. Lock it

1. Copy [`sync.test.js`](sync.test.js) to `test/`, and edit the part at the top. Fit `AROUND` to how this app changes things without the Map.
2. Run it with `UPDATE=1`. It writes `docs/COMMANDS.md` from the Map, and `test/map.saved.json`. Read both as the owner would, and commit them.
3. Run it again without `UPDATE`. Then break one thing (rename a command in a doc) and see it fail.
4. Put this in the app's `AGENTS.md` or `CLAUDE.md`:

```md
## Commands

Everything this app can do is a command in `src/map.js`, built with `command-graph`.

- Change the Map first, then the view. A handler calls `engine.run`. It never changes state itself.
- A new command has `doc`, limits on its `input`, a useful reason from `can`, `back`, and `examples` if it must be given something.
- A new way to change something gets a row in `docs/MAP.md`.
- Before you say that work is done, run `npm test`. `test/sync.test.js` fails if the Map, the code, the docs and the ledger differ.
- Write rules (`always`, `trace`, `goals`), not a test for each command. See `node_modules/command-graph/skills/sync/WRITING-TESTS.md`.
- Choose other checks from `node_modules/command-graph/skills/rehearsal/CHECKS.md`.
- Never run `UPDATE=1` only to get green. Say in the commit what changed for the user.
```

## Keep in step

After any change to what the app can do, and before you say that it is done:

1. **Run the sync test.** Each failure says what differs:

   | It says | Usually |
   | --- | --- |
   | the Map has a bug | the change broke a rule: fix the command, and follow `way` to see it |
   | the shape differs | read `worse` first, then `added.moves` for a way past a rule. Meant? `UPDATE=1`, and say why |
   | the reference is old | `UPDATE=1`, and read what changed |
   | an unknown name | a command was renamed or removed, and something still asks for it. `like` has the likely one |
   | `around` went up | new code changes state without the Map: make it a command |

2. **Look for what no test can see.** Read the diff for new handlers, requests and writes. Is each in the ledger? `AROUND` is a pattern, and misses what it was not written for.
3. **Settle who is right.** When the Map and the code differ, neither wins by default. Find out which one the user sees and which one was meant. If you cannot tell, ask the owner.
4. **Run `checkup` and read `next`.** An app that has grown an effect, a role or a text field needs a check that it did not need before.

## Report

Say: rows in the ledger by state (from the test, not from memory), what `checkup` found and what became of each `bug` and `look`, whether `whole` was true, which rules you added and that you saw them fail, and what is left. If something is not ported, that comes first.

When the Map is whole and its tests are green, the app is right, and not yet easy. Offer a [rehearsal](../rehearsal/SKILL.md).
