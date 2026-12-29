# SPLKit (`spl-kit`) — Layer 1 | Env: node, browser

Host-agnostic SPL runtime bridge (`createSplHost`), declarative SPL-to-Atlas compiler (`compileSplStudioToAtlas`), universal `loadSplSpec()`, and Node `verifySplFile()`.

## Import
- Repo: `import * as SPLKit from './kits/spl-kit/index.mjs'`
- Subpath: `import * as SPLKit from 'stellate88/spl-kit'`

## API
- **sync:** `createSplHost({ graph, readState?, libraries? })`, `compileSplStudioToAtlas(studioSpec, opts?)`
- **async:** `loadSplSpec()`, `verifySplFile(filePath, opts?)` (Node only)

## Example
```js
import { createSplHost, compileSplStudioToAtlas, loadSplSpec } from './kits/spl-kit/index.mjs';
const host = createSplHost({ graph: engine });
host.exec('track.level', { value: 64 }); // normalizes '.' <-> ':'
const compiled = compileSplStudioToAtlas({ id: 'mini', title: 'Mini', tree: { kind: 'knob', title: 'Drive' } });
const spec = await loadSplSpec();
```

## Invariants
- Zero static `node:*` imports; `verifySplFile()` lazily loads `node:child_process` only when called in Node.
- `compileSplStudioToAtlas().shell` always satisfies `AtlasKit.defineShell()`.
