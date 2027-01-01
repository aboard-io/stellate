# Working on command-graph

Shared terminology used across `command-graph` and `zoom-atlas`:

- **Map** — everything the application understands and can do.
- **Goal** — what the user wants to accomplish.
- **Plan** — an authored example of accomplishing it.
- **Path** — a possible route from the current state.
- **View** — a representation of some part of the map and its current state.
- **Studio** — a working collection of views assembled around a goal.
- **Atlas** — the system that instantiates, arranges, and navigates them.

## Guidelines

- For rehearsals and interaction design work, read [`skills/rehearsal/SKILL.md`](skills/rehearsal/SKILL.md) and [`TESTING.md`](TESTING.md) first.
- To choose a test or a check, run `checkup` and read [`skills/rehearsal/CHECKS.md`](skills/rehearsal/CHECKS.md). To port an app, or to bring a Map back in step with its code, use [`skills/sync/SKILL.md`](skills/sync/SKILL.md).
- A new check needs a row in `CHECKS.md` and a test under the same number in `test/checks.test.js`. Code in the skills is run by `test/skills.test.js`.
- Rehearse in Node against the real command Map. Keep browsers, screenshots, and vision out of the rehearsal loop.
- If a simulated hand cannot discover or verify an outcome, extend the Map's observations, arguments, refusal reasons, or help metadata. Do not duplicate application rules inside the hand or player.
- Keep visual rendering checks (clipping, contrast, layout) separate from headless rehearsals. Rehearsals must run without a browser installed.
- Keep all `import` and `export` statements in `.js` files single-line so `zoom-atlas/tools/atlas/plain.mjs` can bundle them without a build step.
- Verify changes with `npm test` and `npm run types`.
- When reporting a rehearsal, state the Goal, the Path taken, any command refusals, the observed outcome, and anything still requiring human judgment.
