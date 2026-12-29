# Read the Stellate handbook

To make a first song, open the [player’s manual](../ui/docs/first-song.md) in Stellate. You can run its examples while you read.

To build a tool, start with [three notes in JavaScript](handbook/start.md). Then choose a boundary in the [SDK guide](KITS.md). Each kit has a runnable example, a list of exports and links to the implementation.

To change Stellate itself, start with [Inside Stellate](handbook/contents.md). The chapters follow a song from its first edit through composition, instruments, effects and playback. The last two sections cover open questions and measurements.

## Read locally

From the repository root, install the locked dependencies with `npm ci`. Run `npm run docs:build` and serve `build/handbook` with `python3 -m http.server 8080 --directory build/handbook`. Open [the reader](http://localhost:8080) and press `/` to search.

The [writing guide](handbook/writing.md) explains how source comments become chapters and translation units. The [agent guide](handbook/agents.md) describes the same search from a terminal.
