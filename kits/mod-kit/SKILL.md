# ModKit

Preview how a parameter changes over time in a browser or Node. Use an automation lane for a sequence of edits and an LFO for a repeating motion.

## Hold a value, then fade

```js
import { evaluateLane, evaluateLfo } from './kits/mod-kit/index.mjs';

console.log([1, 2, 3].map(bar => evaluateLane([
  { bar: 0, val: 20, to: 'HOLD' },
  { bar: 2, val: 80 },
  { bar: 4, val: 0 },
], bar))); // [20, 80, 40]
console.log(evaluateLfo({ shape: 0 }, 0.25)); // 1
```

A hold ends exactly at the following point. At a shared bar the last edit wins. The lane preserves your value units. An empty lane returns 0.5.

## Wire a control

Pass `createModPart()` to [CommandKit](../command-kit/SKILL.md) and run `mod:wire` with `src`, `dst` and signed percentage `amt`. A negative amount reverses the effect. Use `mod:setAmount` for an existing route. `modGoals()` names what people come to do: find one from their words with `matchGoals`, then ask `goalPaths(engine, goal)` for the commands that get there.

Waveform previews follow [the workstation editor](../../ui/daw-moves.js). Random shapes use deterministic preview noise and may differ from audio playback.
