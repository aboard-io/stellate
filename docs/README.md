# The documents

Use the manual to make music, the SDK handbook to build an app and the engineering notes to work on Stellate itself.

## SDK handbook

Read the [architecture](KITS.md), try a [Studio Template](handbook/studio.md) or open the [SDK standard](handbook/standard.md). To search the complete set, run `npm ci`, `npm run docs:build` and `npm run docs:serve` from the checkout and open <http://127.0.0.1:4173/>. See [writing a guide](handbook/writing.md) and [translating a page](LANGUAGES.md#translate-the-sdk-handbook).

## The manual

The manual opens in the app: switch to **Map** and open **Manual** (`#map/at/lib%2Fmanual`), search in **Library** (`/`), or go directly to a chapter such as `#manual.about-manual/in`. There it has a search, a tree of its chapters, and examples that run. Its files are plain Markdown in [`ui/docs`](../ui/docs), and [`ui/docs/book.json`](../ui/docs/book.json) sets their order.

| Part | Start at |
| --- | --- |
| About the manual | [How to use this manual](../ui/docs/about-manual.md) |
| Getting started | [Setting up](../ui/docs/setting-up.md), [a first song](../ui/docs/first-song.md) |
| User's guide | [Notes and the note editor](../ui/docs/notes.md) and the chapters after it |
| Tutorials | [Follow along: Acid](../ui/docs/play-acid.md) |
| Reference | [Every control of the Studio](../ui/docs/ref/ref-controls.md), [insert effects](../ui/docs/ref/ref-inserts.md), [keyboard shortcuts](../ui/docs/ref/ref-keys.md) |
| SPL language reference | [A tour of SPL](../ui/docs/spl.md), [the grammar](../ui/docs/spl-grammar.md), [the errors](../ui/docs/spl-errors.md) |
| SPL library reference | [The functions that are built in](../ui/docs/ref/functions.md) |
| Appendices | [Limits](../ui/docs/limits.md), [glossary](../ui/docs/glossary.md), [index](../ui/docs/ref/index-a-z.md) |

[The manual standard](MANUAL-STANDARD.md) says how a page is written, how the reference is made from the code, and what checks it. After a change to a chapter, a command or a library, run `npm run manual`. `npm run manual:test` checks the whole manual.

## Engineering notes

These are not part of the manual. They say how the program is built, and why.

### How it is built

| | |
| --- | --- |
| [Tests written in SPL](SPL-TESTS.md) | Where a test goes, how to run them, and the check that everything has one |
| [Architecture](ARCHITECTURE.md) | Where things are, what happens to a press, builds and tests |
| [Moving out of the Studio](MOVE.md) | What the old interface does, where each thing goes in the new one, and the order |
| [The engine, reviewed](ENGINE-REVIEW.md) | The review of December 2026 whose numbered changes the engine's comments cite |
| [The signal chain, measured](SIGNAL-CHAIN.md) | Every stage a sample passes, its limits, what it measures, what to fix next |
| [SMART MIX](SMART-MIX.md) | How it listens, where it puts each part, and how we know it does |
| [The specification](STELLATE88.md) | Every part, by section number. Comments in the code cite it |
| [Content in SPL](SPL-CONTENT.md) | What a musician or a designer writes in scripts, what is made from them, and what stays in JavaScript |
| [The genre model](GENRE-MODEL.md), [genres](GENRES.md), [reading a genre](GENRE-READING.md) | What a genre holds, how unlike they come out, what is weak, and how to write one |
| [The interface rules](HIG.md) | Controls, words, colour and size |
| [The graph](GRAPH.md) | Everything STELLATE can do, by name: how another interface reads it and runs it |
| [The song's commands](../ui/os/README.md) | `ui/os`: its packages, and the rules between them |
| [Use the engine from another program](STUDIO_HOSTS.md) | From Node, a page or C++ |
| [The icons](icons/METAPHORS.md) | What each one is a picture of |
| [Faults](FAULTS.md) | What the console says when something breaks, and how the code says it |
| [Comments on the page](FEEDBACK.md) | The Feedback icon: gather what was said, answer it, and where it is kept |
| [Access](ACCESSIBLE.md) | What works by keyboard and with a screen reader, and the plan |
| [Send in a script](../ui/spl/CONTRIBUTING.md) | Where files go, and what to run |
| [Write a tutorial](../ui/tutorials/README.md), [a studio](../ui/spl/studios/README.md) | The files, and their fields |

### The instruments

| | |
| --- | --- |
| [Instrument design](INSTRUMENT.md) | How a modelled instrument is put together |
| [Piano](PIANO.md), [guitar and drums](GUITAR.md), [electric pianos, mallets and bells](STRUCK.md), [bowed strings](BOWED-STRINGS.md), [wind](WIND.md), [shouts, birds and machines](WILD.md) | One each |
| [The voice](VOICE.md) | With [pop singing](VOICE-POP.md) and [measurements](VOICE-MEASURED.md) |
| [The player](PLAYER.md) | Hands, bow and breath |
| [The score player](SCORE-PLAYER.md) | What is read from a printed score, and what the players add to it |
| [The sound's buffer](SOUND-BUFFER.md) | Gaps in the sound, how they are counted, and what the page does about them |
| [Cubes](CUBE.md) | Sounds with three directions |
| [Four complex voices](COMPLEX-VOICES.md) | Bellwether, Roundelay, Brigade and Spindrift: what each does, its face, what was measured |
| [More synths and drum machines](CLONES.md) | Six monosynths, five drum machines and the kinds of polyphonic synth: what each is, its circuits, what was measured |
| [The cabinets](RACKS.md) | The big modular systems, and every panel in them |
| [Listening tests](LISTENING-TESTS.md) | Compare models with recordings by ear, and the score that goes with it |
| [What else can be a model](MODEL-EVERYTHING.md) | Consoles, players, rooms, genres and SPL as models: what each needs and how it would be judged |
| [Consoles](CONSOLES.md) | Mixing a song the way a kind of record is mixed |
| [What comes next in SPL](SPL-NEXT.md) | The suggestions learnt from the SPL here |
| [The modelling plan](MODELING-PLAN.md) | What comes next for the modelled instruments, and the research behind it |
| [Study sources](STUDY-SOURCES.md) | Recordings worth measuring, with their licences weighed |
| [The modeller, rebuilt](MODELLER.md) | One interface for every model, joints in NEURON, and state that lasts past a note |

### Fitting reports and measurements

| | |
| --- | --- |
| [The model kit](MODEL_KIT.md), [fitting](FIT.md) | How a model is matched to a recording |
| [Modeling report](MODELING_REPORT.md) | What was measured |

### Where it stands

| | |
| --- | --- |
| [What this is for](VISION.md) | One page |
| [Show someone in ten minutes](DEMO.md) | A script for a demonstration |
| [Open checks](ISSUES.md) | What is broken or unproved |
| [The plan](ROADMAP.md) | |
