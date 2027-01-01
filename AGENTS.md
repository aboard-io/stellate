# Stellate 88

**Rehearse with the page closed.** For /rehearsal, beginner journeys and command usability, read [the rehearsal skill](ui/lib/command-graph/skills/rehearsal/SKILL.md). Start with `node tools/rehearse.mjs`. Use the real map in Node, never screenshots or browser automation in the rehearsal loop. If something cannot be discovered or checked, extend the map and replay. Reserve separate rendering tests for actual presentation questions.

Read [the shared working notes](CLAUDE.md) before editing. They describe how to choose focused tests and which checks and release actions require an explicit request.

For product decisions, see [Vision](docs/VISION.md). For implementation, see [Architecture](docs/ARCHITECTURE.md) and [the machine specification](docs/STELLATE88.md). Track outstanding work in [Roadmap](docs/ROADMAP.md) and [Issues](docs/ISSUES.md).

For SDK work, read [the SDK standard](docs/handbook/standard.md). After `npm ci`, use `node tools/kits.mjs inspect <kit-id>` to see the relevant example and declarations. For cross-language questions, build the handbook with `npm run docs:build` and use [section search](docs/handbook/agents.md). Edit source comments and Markdown, leaving generated output under `build/` untracked.

## Commands and command-graph

[command-graph](ui/lib/command-graph/README.md) is vendored in `ui/lib/command-graph`. Where its README and `index.d.ts` disagree, trust `index.d.ts`.

There are two kinds of command here. The song's commands (`S88C`, in `ui/os`) act on the one live song, and `ui/os/core/ask.js` gives them command-graph's help, log and map. The kits' parts (`kits/song-kit/quartet.mjs`, `kits/room-kit/part.mjs`, `kits/mod-kit`, `kits/effect-kit`) are plain command-graph parts whose state can be copied.

| We use | Where |
|---|---|
| Specific refusals | `whyNot` on the song's commands, a string from `can` on a part |
| A sweep of every command | `tests/commands/sweep.js` for the song, `sweep` inside `verifyCommandParts` and `tests/kits-commands.test.mjs` for the parts |
| `explore`, `measure`, and `trace` rules about order | `verifyCommandParts` in `kits/verify-kit`. It asks trace rules of random walks (`fuzz`) as well, because `explore` keeps only the shortest way to each state |
| `matchGoals` and `goalPaths` | `QUARTET_GOALS`, `ROOM_GOALS` and `modGoals()` |
| `createCommandMap` | `C.surface` in `ui/os/core/ask.js` |
| `createPreview` | The genre design preview in `ui/os/app/design-genre.js` |

The song's goals stay in `ui/os/core/goals.js`. They work from facts an action is declared to give, because the song cannot be tried aside. For the same reason confirmations state their own question and do not use `engine.preview`. We do not use `roles`, `schedule` or `clusterMap`. If roles ever come, they only filter what is shown and searched: `engine.run` does not enforce them, so the host or server must.

A new command has:

- **What it does**, in plain words: `tip` for the song, `doc` and a short `label` for a part.
- **A reason for each way it can refuse**: `whyNot` beside `when`, or the string from `can`. Say what is missing or what to choose.
- **Examples** that are valid arguments. A song command that takes arguments can have a `gen` in their place. The sweep reaches a command through these.
- **Needs**, when another command makes it possible, and **next**, when something usually follows.
- **Words** people would look for that are not already in its name.
- A trace rule in the part's test when something must come first.

Keep the rule in the command, not in the view, the test or the player. Check with `node tools/test.mjs "/^(sweep|refusals):/"` and `node --test tests/kits-commands.test.mjs`.
