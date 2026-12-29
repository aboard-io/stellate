# DocKit (`doc-kit`) — Layer 3 | Env: node, browser

Living documentation & contextual help combining `CommandKit.createHelp` (live `can`/`why`/`way`/`next`/`vouch`), playable Markdown + fenced SPL cell parsing (`ui/docs/`), and universal barrel-resolving Kit summaries.

## Import
- Repo: `import * as DocKit from './kits/doc-kit/index.mjs'`
- Subpath: `import * as DocKit from 'stellate88/doc-kit'`

## API
- **sync:** `parsePlayableDoc(markdown, opts?)`, `createContextualHelp({ graph, docs?, locale? })`
- **async:** `generateKitSummary(kitIdOrDir)`

## Example
```js
import { parsePlayableDoc, createContextualHelp, generateKitSummary } from './kits/doc-kit/index.mjs';
const doc = parsePlayableDoc(markdown, { id: 'documents' });
const help = createContextualHelp({ graph: engine, docs: [doc] });
help.helpFor('doc:close');           // { enabled, why, way, next, docs }
const summary = await generateKitSummary('room-kit'); // recursively resolves .d.ts barrels
```

## Invariants
- Zero static `node:*` imports; `generateKitSummary('room-kit')` works in both browsers and Node and follows local relative `export * from './...'` barrels.
