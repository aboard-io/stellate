# ControlKit (`control-kit`) — Layer 2 | Env: browser, node

Accessible audio controls, DSP visuals (`ui/lib/audio-visuals/`), semantic parameter `HUES`, lazy browser DOM widgets (`loadPlain()`), and command-bound `bindControl(graph, commandId, opts)`.

## Import
- Repo: `import * as ControlKit from './kits/control-kit/index.mjs'`
- Subpath: `import * as ControlKit from 'stellate88/control-kit'`

## API
- **data:** `HUES` (`level`, `tone`, `pitch`, `time`, `space`, `grit`, `move`, `voice`, `plain`)
- **sync:** `bindControl(graph, commandId, opts?)`, `inferControlKind(entry, valueKey?)`, `FxMeasure`, `FxPictures`, `Sketch`, `drawEffectPicture`, `effectKindOf`, `compileSketchPage`, `handWrite`
- **async:** `loadPlain()` (browser DOM only; loads `ui/lib/plain/index.mjs`)

## Example
```js
import { bindControl } from './kits/control-kit/index.mjs';
const bound = bindControl(engine, 'gain:set', { get: s => s.gain.value });
bound.set(75);                       // dispatches gain:set and updates ARIA attributes
engine.run('undo', {});              // reactively syncs element value & aria-disabled
bound.destroy();
```

## Invariants
- Safe to import in Node (`ui/lib/plain/index.mjs` is loaded lazily via `loadPlain()`).
- `bindControl()` probes an alternate valid value when calling `graph.can()` so no-op guards (`value !== a.value`) do not spuriously mark unlocked controls disabled.
