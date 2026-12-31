# Stellate 88

**Rehearse with the page closed.** For /rehearsal, beginner journeys and command usability, read [the rehearsal skill](ui/lib/command-graph/skills/rehearsal/SKILL.md). Start with `node tools/rehearse.mjs`. Use the real map in Node, never screenshots or browser automation in the rehearsal loop. If something cannot be discovered or checked, extend the map and replay. Reserve separate rendering tests for actual presentation questions.

Read [the shared working notes](CLAUDE.md) before editing. They describe how to choose focused tests and which checks and release actions require an explicit request.

For product decisions, see [Vision](docs/VISION.md). For implementation, see [Architecture](docs/ARCHITECTURE.md) and [the machine specification](docs/STELLATE88.md). Track outstanding work in [Roadmap](docs/ROADMAP.md) and [Issues](docs/ISSUES.md).

For SDK work, read [the SDK standard](docs/handbook/standard.md). After `npm ci`, use `node tools/kits.mjs inspect <kit-id>` to see the relevant example and declarations. For cross-language questions, build the handbook with `npm run docs:build` and use [section search](docs/handbook/agents.md). Edit source comments and Markdown, leaving generated output under `build/` untracked.
