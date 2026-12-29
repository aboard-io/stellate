# EffectKit

Describe the controls for an effect in JavaScript. Turn them into a CommandKit part to give a browser or Node client the same edits and undo history.

## Adjust drive and undo the edit

```js
import { defineEffectLab } from './kits/effect-kit/index.mjs';
import { createEngine } from './kits/command-kit/index.mjs';

const lab = defineEffectLab({
  id: 'drive',
  params: { gain: { min: 0, max: 3, def: 1 } },
  choices: { mode: { values: ['soft', 'hard'] } },
});
const graph = createEngine({ parts: [lab.toCommandPart()] });
graph.run('drive:set_gain', { value: 2 });
graph.history.undo();
console.log(graph.slices['drive']?.['gain']); // 1
```

Numeric controls use `set_` commands. Choices use `choose_` commands. The generated `reset` restores declared controls together. Give each control a unique name and keep its default inside the allowed range. A fractional step allows fractional values.

## Connect a processor

The part stores settings. Your processor supplies the sound. Use `EFFECT_LABS` to browse built-in processors and `SOUND_PATH_STAGES` to trace the signal. The [audio visuals library](../../ui/lib/audio-visuals/index.mjs) supplies `FxMeasure` and `FxPictures`.
