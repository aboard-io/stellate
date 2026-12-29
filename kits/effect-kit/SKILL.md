# EffectKit (`effect-kit`) — Layer 1 | Env: node, browser, cpp

The 10 Effect Labs catalog (`Fuzzlab`–`Looplab`), DSP-88 effect limits, `SOUND_PATH_STAGES`, declarative `defineEffectLab()` -> `CommandKit` part builder, and `FxMeasure` / `FxPictures`.

## Import
- Repo: `import * as EffectKit from './kits/effect-kit/index.mjs'`
- Subpath: `import * as EffectKit from 'stellate88/effect-kit'`

## API
- **data:** `EFFECT_LIMITS`, `SOUND_PATH_STAGES`, `EFFECT_LABS` (10 labs)
- **sync:** `defineEffectLab(spec)`, `FxMeasure`, `FxPictures`
- **async:** `loadEffectLabFaces()`

## Example
```js
import { EFFECT_LABS, defineEffectLab, loadEffectLabFaces } from './kits/effect-kit/index.mjs';
const lab = defineEffectLab({
  id: 'mini-fuzz',
  params: { drive: { label: 'Drive', min: 0, max: 3, def: 1 } },
  choices: { mode: { label: 'Mode', values: ['tape', 'valve'], def: 'tape' } },
});
const part = lab.toCommandPart();    // passes CommandKit.explore() exhaustively
const faces = await loadEffectLabFaces();
```

## Invariants
- `defineEffectLab().toCommandPart()` emits exact per-key undo commands for `reset`, ensuring `explore()` proves `whole: true` and `broken: null`.
- `loadEffectLabFaces()` is `async` and works in both browsers and Node.
