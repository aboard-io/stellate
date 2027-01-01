# SongKit

Build a four-way instrument blend or browse the score library in Node or a browser.

## Hear one corner in isolation

The pad runs from 0 to 1 on both axes. Each corner has a weight. Multiply that weight by the instrument’s gain to get its contribution to the mix.

```js
import { createQuartet, evaluateQuartetMix } from './kits/song-kit/index.mjs';

const quartet = createQuartet({ blend: { x: 0, y: 0 } });
const mix = evaluateQuartetMix(quartet);
console.log(mix.map(slot => slot.effectiveGain)); // [1, 0, 0, 0]
```

Omit the slots to start with four library sounds. To choose your own, supply exactly four slots with kinds from `QUARTET_SLOT_KINDS`. Muting one leaves the other gains unchanged.

## Add editing and browsing

Use `createQuartetPart` with [CommandKit](../command-kit/SKILL.md) for undoable controls. Its pad uses whole steps from 0 to 4. Divide by four before passing those coordinates to the mix. `QUARTET_GOALS` names what people come to do, for `matchGoals` and `goalPaths`.

Use `listScores({ composer: 'Bach' })` to browse entries. Keep each score’s source, credit and licence with it. Pass an entry’s id to `readScoreSource` to open its SPL text. A custom directory requires Node.
