# For whoever builds a part of STELLATE 88 away from the rest

Several builders work at once, each on a branch of its own. One person joins them. This is what makes the joining easy and the parts
fit.

## Before anything

Read CLAUDE.md, docs/ARCHITECTURE.md, docs/GRID.md and docs/PLUGIN-STANDARD.md, and then the document of your own part.
A fresh checkout plays: `npm ci`, then `node tools/build.mjs web` or `node tools/serve.mjs`. The committed `ui/s88engine.*` is the
engine of this source. If you change C++, build your own with `JOBS=4 S88_ENGINE_DIR=build/mine sh wasm/build.sh` and run
tests with `S88_ENGINE_DIR=build/mine` (a relative path). Do not commit `ui/s88engine.*` or change a `?v=` tag.

## What the owner wants

- Keep like with like. Controls stand at the top and inside the thing they change. Nothing leaves its border.
- The names that producers use. Few words. No second line of text in a menu. American spelling.
- No name of a real company, product or living person anywhere in the app. An architecture that everybody knows may be
  modelled. Its name, panel, drawing and logo are ours. No sample, ROM, firmware or preset of anybody else's, and no source under a
  licence that is not MIT, BSD, zlib, CC0 or alike. Facts and published circuits are studied; words and code are not copied.
- What a hand can move is blue, and nothing else is that blue. Colour means a kind.
- An instrument is shown as it is, with where it is played and where it is heard from. A gesture varies: identical bends
  and identical strokes sound like a machine. Noise is heard as static, so the tone carries the character. A hit needs a body.
- A phone first: 45 px under a finger, wrap, never sideways.
- Wit comes from physics, not from decoration.
- There are no users yet. Formats and names may change. One thing has one name everywhere.

## Rules of the code

- The song is changed by commands only (ui/os/app), each with label, tip, icon, args and `whyNot`. One gesture is one Undo. Every pointer
  action is a command too (docs/GRAPH.md).
- Nothing allocates in the engine's `process()`. Memory is asked for only by songs that use the thing. The engine starts at 64 MB.
- The page draws only what is seen and only when something moved. A room lets go of all that it holds when it is closed: listeners on
  the engine go through `M.statusTo` and are taken off on `pagehide`. New scripts wait until they are wanted (`node tools/later.mjs`).
- New files need a home in products/products.json. New texts go in ui/locales/en/*.ftl. Short lines, code a person can read.
- Put what is yours in files and folders of its own, and touch shared files in as few lines as you can.

## The loop

1. Write down what would make this part excellent, and two or three real jobs a musician would do with it.
2. Build the smallest whole thing. Rehearse the jobs with no page (`node tools/rehearse.mjs`), count, cut.
3. Measure the sound: peak, loudness, spectrum, clicks (`tests/clicks.test.mjs`, `tools/turns.mjs`), CPU, block-size independence.
4. Look at your own pictures at 1440x900 and 390x844 and use it as a person would. Nobody here can hear: say so where it matters, and
   leave the examples to be listened to (`tools/spl.js`, 10 to 15 s each, named in your report).
5. Run only the tests your change can break. Never the gate.

## When you are done

Commit in small steps on your own branch and push it often. Merge `next` into it once at the end if that is easy. Generated files
(commands.json, later-index.js, catalog-en.js, search.json, docs/llm) are made again by whoever joins, so a clash there does not matter.
No pull request, no deploy, no push to another branch. The report is short: what a person can now do and where, what was measured, what
is not proved, what is left.

## A model of a real instrument is reviewed by others
No exceptions: two other companies' models look at every modelled instrument, and one listens, before the owner does. Whoever has
no way to reach them (a cloud session) commits small pictures (`docs/table/NAME-desk.jpg`, `-near.jpg`, `-phone.jpg`, under 200 KB
each; for a synth `docs/synths/NAME.jpg`) and the real thing's parts and measures with sources, and says "ready for review: NAME" in the
commit message. Every part that a player would name is there, at its true size, and answers a finger on a phone 390 px wide: at
least 44 px to touch, a near view where the part is small, seen to move and heard at once.

Commit messages end with `Co-Authored-By: Claude Code <noreply@anthropic.com>`. No model is named in commits or files.
