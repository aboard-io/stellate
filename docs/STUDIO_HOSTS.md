# Use the engine from your own program

A host can read, arrange and edit a song without opening the workstation or starting an audio device. This guide uses Stellate's JavaScript composer and energy curves from Node. The same song model works on a web page or in a screen reader tool.

## A host in 20 lines

The host owns the song JSON. Supply [studio-control.js](../ui/studio-control.js) with callbacks to read the current song, replace it after arranging a score and write a changed field after applying a plan.

Run these commands from the repository root to create the input file.

```sh
mkdir -p build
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

Look for a list of track names followed by the points of a level curve on track zero, the drums. Use `plan` to preview the proposed automation. Only `apply` writes it to the song.

| Call | Does |
| --- | --- |
| `describe()` | The song's name, speed, sections and tracks, and the genres and scores there are |
| `guideSeed(genre, seed)` | Remembers a seed for a genre, or makes one |
| `composerCurve(genre, curve)` | Remembers a curve for a genre: numbers from 0 to 1, or a name such as `RISE` |
| `arrange(score, genre, seed, curve)` | Writes a printed score for a genre's band and calls `replace` |
| `plan(curve, tracks, targets)` | Works out level, `cutoff` or `sendA` curves and changes nothing. One number for each bar, and one at the end. Lanes a person drew are left alone |
| `apply(plan)` | Calls `set` with them. Do this when the person says yes |

To persist settings, pass `storage` with `getItem` and `setItem` methods. [The in-memory host test](../tests/studio-control.test.mjs) shows a complete example. Run it with `node tests/studio-control.test.mjs`.

## Sound

| Where | Use |
| --- | --- |
| A browser | [web-backend.js](../ui/web-backend.js) loads [worklet.js](../ui/worklet.js) and `s88engine.wasm`, and talks to them by messages. It needs only a server for files |
| The command line | [s88engine.js](../ui/s88engine.js) in Node, as [this test](../tests/performer.test.mjs) uses it, with no sound card |
| C++ | [src/stellate88](../src/stellate88): [Architecture](ARCHITECTURE.md) says what is where |

## Screens

To embed a specific view in another site, use its address as the frame source. For example, append `#room:recording/in` or `#manual.first-song/in` to the page URL. See [address formats](SHELLS.md#an-address-says-where-you-are).

For an SDK app with its own entry point, check the fields in `app.json` before mounting views.

```include
studio-kit#validateappmanifest
```
