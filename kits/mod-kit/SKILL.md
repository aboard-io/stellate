# ModKit (`mod-kit`) — Layer 1 | Env: node, browser

Unified modulation: `LFO_SHAPES`, `MOD_SOURCES`, deterministic `evaluateLfo` / `evaluateLane` evaluators, and native `CommandKit` modulation part (`wire`, `unwire`, `setAmount`, `setLfoShape`, `setLanePoint`).

## Import
- Repo: `import * as ModKit from './kits/mod-kit/index.mjs'`
- Subpath: `import * as ModKit from 'stellate88/mod-kit'`

## API
- **data:** `LFO_SHAPES` (14), `MOD_SOURCES` (20)
- **sync:** `evaluateLfo(lfo, cycles)`, `evaluateLane(points, bar)`, `createModPart(opts?)`

## Example
```js
import { evaluateLfo, evaluateLane, createModPart } from './kits/mod-kit/index.mjs';
evaluateLfo({ shape: 0, uni: false }, 0.25); // 1
evaluateLane([{ bar: 0, val: 0, to: 'LINEAR' }, { bar: 4, val: 100, to: 'HOLD' }], 2); // 50
const part = createModPart({ maxRoutes: 4 });
```

## Invariants
- Pure JS with zero DOM and zero `node:*` imports.
- `createModPart()` pre-initializes `lanes` keys per target and uses a strict `items` schema on `restoreLane` so undo matches initial state during `explore()`.
