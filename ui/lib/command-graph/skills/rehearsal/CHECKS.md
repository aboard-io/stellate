# Choosing a check

Every check `command-graph` has, by the question it answers. All are exported from `command-graph` and run in Node without a browser.

## How to pick

1. **Run `checkup` first.** It runs every check that needs only the parts, and its `next` list names the checks this app still lacks, each with the reason.

   ```js
   import { checkup, part } from 'command-graph';

   const cart = part({
     name: 'cart',
     state: { tea: 0, paid: false },
     commands: {
       put: {
         doc: 'Set the cups of tea',
         input: { type: 'object', properties: { n: { type: 'integer', minimum: 0, maximum: 3 } }, required: ['n'] },
         examples: [{ say: 'two cups', args: { n: 2 } }],
         can: c => !c.state.paid || 'It is paid',
         does: (c, a) => ({ set: { tea: a.n }, back: [['put', { n: c.state.tea }]] }),
       },
       pay: { doc: 'Pay', can: c => c.state.tea > 0 || 'The basket is empty', does: () => ({ set: { paid: true } }) },
     },
   });
   const report = checkup([cart], {
     goals: [{ id: 'paid', name: 'Pay for tea', done: s => s.cart.paid === true }],
     node: s => (s.cart.paid ? 'paid' : s.cart.tea ? 'filled' : 'empty'),
     always: s => s.cart.tea >= 0,
   });
   console.log(report.ok, report.whole); // true true
   console.table(report.findings);       // undo passes over cart:pay
   console.table(report.next);           // trace, logs, saved, rehearse
   ```

2. **Fix every `bug`. Judge every `look`.** A `look` may be right for this app: say so to the owner, or change the app. Do not silence it.
3. **Read `whole` before you believe a clean report.** `false` means only part of the graph was seen. Do what `next` says about it (usually `words`, or a `minimum` and `maximum`).
4. **Then pick by what you are changing:**

   | You are | Pick |
   | --- | --- |
   | adding or changing a command | 1, 3, 8, 11, 22 (all in `checkup`) |
   | adding an effect, a server call or a timer | 4, then 9 on the live app |
   | adding steps, approvals or statuses | 6, 12, 13, 16 |
   | fixing a reported fault | 10 first, then the rule in 1 or 6 that would have caught it |
   | changing a control or a gesture | 27, 28, 23 |
   | moving commands, menus or modules | 17, 26, 31 |
   | making work easier | 18, 19, 20, 21, then 24 |
   | writing docs, or reviewing an agent's work | 31, 35 |

5. **Stop at the cheapest check that can fail for the fault you fear**, and see it fail once (33) before you trust it.

## Is it right?

| # | Question | Use | How, and what it cannot see |
| --- | --- | --- | --- |
| 1 | Can it get into a state that must never be? | `explore` | Give the rule as `always`. Exact when `whole`. |
| 2 | What is the shortest way to the fault? | `explore` | `broken.way` is the repro. Turn it into a test as it is. |
| 3 | Does undo give everything back, and is a command the same twice? | `explore` | Always on. A command with no `back` is passed over by undo and is no fault: `checkup` names those. |
| 4 | What if the server fails, or answers out of order? | `explore` | Give `answers` like the real ones. Failure and every order are tried for you. |
| 5 | What if there are too many states to try? | `fuzz` | Several seeds, and the same `always` and `trace`. Finding nothing is no proof. |
| 6 | Can a step be skipped? | `explore` | Give `trace` and `node`. `step` is a name that `node` returns, `by` is a full command id. For a recorded history, `checkTrace`. |
| 7 | Do opposites cancel out (split and join, add and remove)? | `residue` | Run both, compare whole states. Undo cannot find this: it goes back by another way. |
| 8 | Does a command throw, or do nothing? | `sweep` | Pass the parts, not an engine, to see throws. |
| 9 | Does the live page or server hold up? | `stroll` | Random walk over the real thing, with your `rules`. Slow: after the others. |
| 10 | Is this reported fault fixed? | `replay` | Keep the user's `engine.log` as the test. It has no refusals. |

## Is it well made?

| # | Question | Use | How, and what it cannot see |
| --- | --- | --- | --- |
| 11 | Which commands can never be done? | `explore` | `never`. Exact when `whole`. |
| 12 | Where does everything stop? | `explore` | `stuck`. Finished work stops too: `goals` in `checkup` tells them apart. |
| 13 | Where is the Goal lost while there is still something to do? | `traps` | Exact, and undo is not counted as a way out. With names: `measure` of `structure`, `unfinishable`. |
| 14 | Which step has no other way round it? | `measure` | `bridges` of `structure(graph, { node, goals })`. Normal in a straight line. Ask whether that step may fail. |
| 15 | Where do people go in circles, or too far? | `measure` | `cycles` and `depth`, with `node`. |
| 16 | How often does work change hands? | `measure` | `handoffs`. Give `structure` the `roles` of each command. |
| 17 | Are the modules cut in the right places? | `regroup` | Of `coupling(graph)`. Sees commands that open or close each other, and not two that share data quietly. |

## Is it easy?

| # | Question | Use | How, and what it cannot see |
| --- | --- | --- | --- |
| 18 | How many steps does each Goal take at best? | `goalPaths` | From any live state. For all Goals from the start: `outline`. It tries examples only, so give examples or `calls`. |
| 19 | How far round do people really go? | `detour` | Of a real log. Give what `engine.heard` tells, which has the refusals. |
| 20 | What is done again and again by hand? | `createHelp` | `friction(log).again`. Add one command that does the row, and name it in `spares`. |
| 21 | What are people refused most? | `createHelp` | `friction(log).why`. Say more in the reason, add `needs`, or let it be done. |
| 22 | Is the help true? | `vouch` | Hints, `needs` and examples, in every state. |
| 23 | Where does the pointer go to waste? | `createHand` | `friction()`: travel, scrolls, presses of which nothing came. |
| 24 | Did the change make it easier, and lose nothing? | `rehearse` | Then `compare`. `worse` outranks any saving. |
| 25 | Can somebody use it who knows only the commands? | `sheet` | Give a model the sheet and the Goal, never the code. |
| 26 | What belongs in one menu? | `habits` | Then `regroup(links, { group })` with the menus that there are. Needs real logs. |

## Is the interface right?

| # | Question | Use | How, and what it cannot see |
| --- | --- | --- | --- |
| 27 | Does every way through a control work? | `tour` | `follow` walks the real control. |
| 28 | Do conditions clash (touch, scrolled, narrow)? | `pairs` | Every two together, not every combination. |
| 29 | Does one key mean two things? | `clashes` | Say with `meets` which can be active at once. |
| 30 | Does what the data promises agree with what can be done? | `agree` | Read `unasked` too: those were not checked. |

## Will it stay so?

| # | Question | Use | How, and what it cannot see |
| --- | --- | --- | --- |
| 31 | What did this change do to the shape of the app? | `drift` | Of a saved `outline` and a new one. A shortcut past a rule shows in `added.moves`, not in `worse`. |
| 32 | Does a count creep up? | `ratchet` | Keep `outline(graph).counts`, handlers outside the Map, known failures. |
| 33 | Would this test see the fault? | `planted` | Put the fault in, see red, take it out. |
| 34 | What does it all look like? | `asItems` | Draws the graph in `zoom-atlas`. For a person to look at. |
| 35 | Do the docs and the page name commands that exist? | `mentions` | Full names (`part:command`) only. |
| 36 | Does an app with its own stores keep its rules, whichever command is run? | `createLive` | Give `rules` and `check: true`. Every command that is asked for is held against all of them, and `engine.broken` says which, where and why. Start from `manners`. Or hold one command against them with `engine.check(id, args)`, which puts everything back: do that for every command in every document you have, and add `undoing`. It sees only the states that were reached: walk the app with `stroll` or a walk of its own. |
| 37 | Can this rule fail at all? | `idle` | Of the list of rules. Each carries `breaks`, a step that must break it. |

## What none of them can see

Layout, contrast and clipping (one look at the real page), permission on the server (`roles` hides a command and does not stop it), what people want, and whether it is beautiful. Ask the owner.
