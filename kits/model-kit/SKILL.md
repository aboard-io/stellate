# ModelKit (`model-kit`) — Layer 1 | Env: node, browser, cpp

Physical modeling SDK for BUILT instruments: resonators, exciters, radiators, limits, spec builder/validator, `use "instrument"` SPL generator, and `MODEL_REGISTRY.json` loader.

## Import
- Repo: `import * as ModelKit from './kits/model-kit/index.mjs'`
- Subpath: `import * as ModelKit from 'stellate88/model-kit'`

## API
- **data:** `BUILT_LIMITS`, `RESONATORS`, `EXCITERS`, `RADIATORS`
- **sync:** `createModelSpec(name?)`, `addPart`, `addJoin`, `addControl`, `setPlay`, `validateModelSpec(spec)`, `modelSpecToSpl(spec)`
- **async:** `loadModelRegistry()`

## Example
```js
import { createModelSpec, addPart, addJoin, addControl, setPlay, validateModelSpec, modelSpecToSpl, loadModelRegistry } from './kits/model-kit/index.mjs';
const spec = createModelSpec('Glass Marimba');
addPart(spec, 'hit', 'mallet', { hardness: 0.7 });
addPart(spec, 'bar', 'bar', { decay: 0.8 });
addJoin(spec, { excite: 'hit', on: 'bar' });
addControl(spec, 'BRIGHT', 'Mallet hardness', 0.5, [{ part: 'hit', param: 'hardness', lo: 0.1, hi: 1, curve: 'exp' }]);
setPlay(spec, { exciters: ['hit'] });
validateModelSpec(spec).ok;          // true
const spl = modelSpecToSpl(spec);
const { registry, instruments, parts } = await loadModelRegistry();
```

## Invariants
- Enforces `BUILT_LIMITS` (`maxParts: 32`, `maxControls: 7`, `maxControlName: 8`, `maxTipLen: 79`).
- `curve: 'exp'` requires strictly positive `lo > 0` and `hi > 0`.
- `loadModelRegistry()` is `async` and zero static `node:*` imports.
