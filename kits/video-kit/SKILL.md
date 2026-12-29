# VideoKit (`video-kit`) — Layer 1 [optional] | Env: node, browser, cpp

VSE-88 fantasy video chip constants (`VIDEO_SPEC`, 10 `VIDEO_MODES`) and instantiable `createVideoEngine(host)` facade.

## Import
- Repo: `import * as VideoKit from './kits/video-kit/index.mjs'`
- Subpath: `import * as VideoKit from 'stellate88/video-kit'`

## API
- **data:** `VIDEO_SPEC`, `VIDEO_MODES` (10 modes)
- **sync:** `createVideoEngine(host)` (`setMode`, `setSize`, `renderFrame`, `call`, `dispose`)

## Example
```js
import { VIDEO_MODES, createVideoEngine } from './kits/video-kit/index.mjs';
const engine = createVideoEngine(host);
await engine.setMode(VIDEO_MODES[0].id);
await engine.setSize(320, 200);
await engine.renderFrame(0);
```

## Invariants
- Pure JS with zero DOM and zero `node:*` imports; optional Kit only imported by visual labs and VSE-88 apps.
