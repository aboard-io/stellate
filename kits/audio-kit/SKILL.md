# AudioKit (`audio-kit`) — Layer 1 | Env: node, browser, cpp

Unified `AudioHost` contract, instantiable `createAudioEngine(host)`, real 48 kHz WASM `createNodeHeadlessHost` (with optional `loadBanks` for samples/tables/GM), buffer analysis, and C++17 static target map.

## Import
- Repo: `import * as AudioKit from './kits/audio-kit/index.mjs'`
- Subpath: `import * as AudioKit from 'stellate88/audio-kit'`

## API
- **data:** `CPP_TARGETS` (`s88_musl_math`, `s88_dsp_core`, `s88_micro`, `s88_engine`)
- **sync:** `analyzeBuffer(left, right)`, `createAudioEngine(host)`, `createBrowserHost(backend, opts?)`, `createMockHost(handlers?, opts?)`
- **async:** `createNodeHeadlessHost({ sampleRate?, blockSize?, loadBanks?, engineDir? })`

## Example
```js
import fs from 'node:fs';
import { createNodeHeadlessHost, createAudioEngine } from './kits/audio-kit/index.mjs';
const host = await createNodeHeadlessHost({ sampleRate: 48000, loadBanks: true });
const engine = createAudioEngine(host);
await engine.setSong(fs.readFileSync('ui/songs/river.json', 'utf8'));
await engine.call('transport', { mode: 'PATTERN' });
await engine.start();
const { metrics } = engine.renderBlocks(64); // peak > 0.05, hasNaN === false
engine.dispose();
```

## Invariants
- Zero static `node:*` imports; `createNodeHeadlessHost()` lazily imports Node modules only when called in Node.
- Pass `loadBanks: true` (`['samples', 'tables']`) or `['samples', 'tables', 'gm']` when rendering sample or drum-kit songs headlessly.
- Always call `engine.dispose()` in a `finally` block.
