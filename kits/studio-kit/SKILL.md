# StudioKit (`studio-kit`) — Layer 3 | Env: node, browser

Catalog of 14 mountable Atlas music views (including `quartet` and `room_3d`), `createStudioPlugin()`, and 5-file Prompt-to-App manifest validator (`validateAppManifest`).

## Import
- Repo: `import * as StudioKit from './kits/studio-kit/index.mjs'`
- Subpath: `import * as StudioKit from 'stellate88/studio-kit'`

## API
- **data:** `STUDIO_KINDS` (14 view kinds)
- **sync:** `createStudioPlugin({ name?, version?, about?, kinds?, views? })`, `validateAppManifest(manifest)`

## Example
```js
import { STUDIO_KINDS, createStudioPlugin, validateAppManifest } from './kits/studio-kit/index.mjs';
const plugin = createStudioPlugin({ kinds: ['quartet', 'room_3d'] });
validateAppManifest({ id: 'my-synth', title: 'My Synth', kits: ['command-kit', 'audio-kit'], shell: 'instrument', entry: './surface.js' });
```

## Invariants
- `manifest.id` must be lowercase kebab-case; `manifest.shell` must be `'daw'`, `'instrument'`, or `'pocket'`.
- Pure JS with zero DOM and zero `node:*` imports.
