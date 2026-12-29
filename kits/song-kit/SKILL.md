# SongKit (`song-kit`) — Layer 0 [optional] | Env: node, browser

Canonical `SOUND_KINDS` (`MODEL` and `QUARTET` replacing `NEURON`, aligned with `ui/sound-kinds.js`'s `STUDIO`), Quartet 4-instrument blender, classic score catalog (`ui/spl/scores/index.json`), and `Ops` store re-exports.

## Import
- Repo: `import * as SongKit from './kits/song-kit/index.mjs'`
- Subpath: `import * as SongKit from 'stellate88/song-kit'`

## API
- **data:** `SOUND_KINDS` (`['MODEL', 'QUARTET', 'CUBE', 'SAMPLE', 'AUDIO', 'STUDIO', 'VOICE']`), `QUARTET_SLOT_KINDS` (`['MODEL', 'CUBE', 'SAMPLE', 'STUDIO', 'VOICE']`)
- **sync:** `createQuartet(spec?)`, `blendWeights(x, y)`, `evaluateQuartetMix(quartet)`, `createQuartetPart(initial?)`, `Ops`, `createDocumentStore`
- **async:** `listScores(opts?)`, `groupScoresByComposer(opts?)`, `readScoreSource(id, opts?)`

## Example
```js
import { SOUND_KINDS, createQuartet, blendWeights, listScores } from './kits/song-kit/index.mjs';
SOUND_KINDS.includes('STUDIO');      // true (NEURON & RACK are absent)
blendWeights(0.25, 0.75);            // 4 corner weights summing to 1.0
const q = createQuartet({ name: 'Strings' });
const scores = await listScores({ composer: 'bach' });
```

## Invariants
- `listScores()`, `groupScoresByComposer()`, and `readScoreSource()` are `async` and load `ui/spl/scores/index.json` via `fetch()` in browsers or lazy `node:fs` in Node.
- `createQuartet()` requires 4 slots and defaults to real `ui/presets/library.json` IDs.
- Use `STUDIO` (matching live `ui/sound-kinds.js`), never `RACK` or `NEURON`.
