# ModelKit

Build a physical instrument in Node or a browser. Start with a part that supplies energy and a part that resonates. Connect them, then tell the instrument which part responds to a key.

## Strike a bar

```js
import { createModelSpec, addPart, addJoin, setPlay, validateModelSpec, modelSpecToSpl } from './kits/model-kit/index.mjs';

const model = createModelSpec('Wood bar');
addPart(model, 'hit', 'mallet');
addPart(model, 'body', 'bar');
addJoin(model, { excite: 'hit', on: 'body' });
setPlay(model, { exciters: ['hit'] });

const check = validateModelSpec(model);
if (!check.ok) throw new Error(check.errors.join('\\n'));
console.log(modelSpecToSpl(model));
```

The builder edits the same object at each step. Use unique part ids. A numbered port such as `body.1` refers to a port on that part.

## Give a player control

Bind a parameter with `addControl`. Its initial value runs from 0 to 1. An exponential curve needs positive endpoints. Check `BUILT_LIMITS` before generating large instruments.

The generated program calls the [instrument SPL library](../../ui/spl/libraries/instrument.spl). Validation checks graph structure. Use [SPLKit](../spl-kit/SKILL.md) to check the resulting file against the language and runtime.

## Inspect fitted models

```js
import { loadModelRegistry } from './kits/model-kit/index.mjs';

const { registry } = await loadModelRegistry();
console.log(registry.latest?.avgScore);
console.table(registry.models.map(({ name, family, bestScore }) => ({ name, family, bestScore })));
```

The [registry](registry.json) records each calibration run and the latest model parameters. A higher score means a closer match to the reference sample under the fitter's metric. See [percussion fitting](../../docs/MODEL_KIT.md#percussion-fitting) for how to evaluate a new fit before updating the catalogue.
