# VerifyKit (`verify-kit`) — Layer 3 | Env: node

Closed-loop verification gate for LLM-authored apps: exhaustive command-graph proofs (`explore`, `clashes`, `vouch`), theme contrast checks, real 48 kHz WASM audio checks + mutation sensitivity (`deltaRms`), and unified `verifyApp()`.

## Import
- Repo: `import * as VerifyKit from './kits/verify-kit/index.mjs'`
- Subpath: `import * as VerifyKit from 'stellate88/verify-kit'`

## API
- **sync:** `verifyCommandParts(parts, opts?)` → `{ ok, states, whole, broken, clashes, vouch }`
- **async:** `verifyTheme(theme)`, `verifyAudio(host, setupFn?, opts?)`, `verifyApp({ manifest?, parts?, theme?, audioHost?, audioSetup?, audioOpts? })`

## Example
```js
import { verifyCommandParts, verifyAudio, verifyApp } from './kits/verify-kit/index.mjs';
const cmd = verifyCommandParts(lab.toCommandPart()); // { ok: true, states: 8, whole: true, ... }
const audio = await verifyAudio(host, setupFn, { blocks: 64, minPeak: 0.05, requireChange: true, mutateFn });
const gate = await verifyApp({ manifest, parts, theme, audioHost, audioSetup, audioOpts });
```

## Invariants
- `verifyCommandParts()` extracts command entries for `clashes(commands, opts)` (`twice.length === 0`), inspects `vouch().wrong`, returns numeric `states`, and forwards `opts.explore` to bound `vouch()`.
- `verifyAudio()` rejects `NaN`/`Inf`, clipping, silence below `minPeak`, and zero `deltaRms` when `requireChange: true`.
