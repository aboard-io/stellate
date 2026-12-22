# Use the engine from your own program

The composer, the energy curves and the song format are plain JavaScript with no page, clock or sound card in them. You can use them from Node, from another page or in a tool for a screen reader. This is for people who write code.

## A host in 20 lines

A song is a JSON object. [studio-control.js](../ui/studio-control.js) edits one through functions you give it: how to read the song, how to replace it, and how to set one part of it. The Studio does the same at [spl-ui.js](../ui/spl-ui.js) (search for `createHost`).

Make a song to work on:

```sh
node tools/spl.js ui/spl/songs/river.spl build/first.json
```

Save this as `host.mjs` in the project's folder and run `node host.mjs`:

```js
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { createHost } = require('./ui/studio-control.js');
const band = require('./ui/stellate.js');
band.setGenres(require('./ui/genres.json'));
band.usePresets({ patches: require('./ui/presets/patches.json'), kits: require('./ui/presets/kits.json') });

let song = JSON.parse(readFileSync('build/first.json', 'utf8'));
const host = createHost({
  band,
  read: () => song,
  replace: next => { song = next; },
  set: ([key], value) => { song[key] = value; }
});
console.log(host.describe().tracks.map(t => t.name));
const plan = host.plan([0.2, 0.9, 0.4], [0], ['level']);
host.apply(plan);
console.log(song.automation[0].points);
```

It prints the track names and three points of a level curve on the drums.

| Call | Does |
| --- | --- |
| `describe()` | The song's name, speed, sections and tracks, and the genres and scores there are |
| `guideSeed(genre, seed)` | Remembers a seed for a genre, or makes one |
| `composerCurve(genre, curve)` | Remembers a curve for a genre: numbers from 0 to 1, or a name such as `RISE` |
| `arrange(score, genre, seed, curve)` | Writes a printed score for a genre's band and calls `replace` |
| `plan(curve, tracks, targets)` | Works out level, `cutoff` or `sendA` curves and changes nothing. One number for each bar, and one at the end. Lanes a person drew are left alone |
| `apply(plan)` | Calls `set` with them. Do this when the person says yes |

`storage` is optional: anything with `getItem` and `setItem`. [The test](../tests/studio-control.test.mjs) is a complete host in memory: `node tests/studio-control.test.mjs`.

## Sound

| Where | Use |
| --- | --- |
| A browser | [web-backend.js](../ui/web-backend.js) loads [worklet.js](../ui/worklet.js) and `s88engine.wasm`, and talks to them by messages. It needs only a server for files |
| The command line | [s88engine.js](../ui/s88engine.js) in Node, as [this test](../tests/performer.test.mjs) uses it, with no sound card |
| C++ | [src/stellate88](../src/stellate88): [Architecture](ARCHITECTURE.md) says what is where |

## Screens

The Studio's screens are SPL, in `ui/spl/libraries/ui-*.spl`. They say what is on the screen and [spl-ui.js](../ui/spl-ui.js) makes it. The knobs and sliders are in [hw-controls.js](../ui/hw-controls.js). [Section 16 of the interface rules](HIG.md#16-the-studios-knobs-and-sliders) says how they behave.

To put a page of the Studio in another site, use its address in a frame. Every page has one: `#/source/effects/echo` or `#/docs/first-song`. [routes.js](../ui/routes.js) lists the kinds.
