# AtlasKit (`atlas-kit`) — Layer 2 | Env: node, browser, cpp

Zoom Atlas spatial interface (`ftrain/zoom-atlas`, vendored via `tools/atlas-vendor.mjs`), theme contrast checker, flow graph plugin, and `MUSIC_SHELLS` (`daw`, `instrument`, `pocket`).

## Import
- Repo: `import * as AtlasKit from './kits/atlas-kit/index.mjs'`
- Subpath: `import * as AtlasKit from 'stellate88/atlas-kit'`

## API
- **data:** `MUSIC_SHELLS` (`daw`, `instrument`, `pocket`), `defaults`, `flowPlugin`
- **sync:** `createAtlas`, `definePlugin`, `defineShell`, `defineTheme`, `fromRows`, `fromPages`, `fromTree`, `fromServer`, `tell`, `asItems`, `proveExplore`, `proveFuzz`, `flow`, `AtlasError`
- **async:** `check(theme, opts?)`

## Example
```js
import { MUSIC_SHELLS, definePlugin, check, tell } from './kits/atlas-kit/index.mjs';
MUSIC_SHELLS.daw.name;               // 'stellate-daw'
const plugin = definePlugin({ name: 'app/demo', api: 1, version: '1', about: 'Demo', kinds: {} });
const report = await check(theme);
if (!report.ok) console.log(tell(report));
```

## Invariants
- Never hand-edit files under `ui/lib/atlas/`; update upstream `ftrain/zoom-atlas` and re-vendor via `node tools/atlas-vendor.mjs`.
- Shell `columns` / `rows` tracks use numbers (px), `'*'`, or `'auto'` — never `'240px'`.
- Note: vendored `zoom-atlas` `ecaaff48` built-in `'paper'` theme flags one upstream contrast warning (`color.live: '#ff7a1a'` -> `'#fe9a62'`).
