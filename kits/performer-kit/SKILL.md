# PerformerKit

Apply a saved interpretation without moving the written score.

```js
import { interpret } from 'stellate88/performer-kit';
const score = [{ n: 65, s: 0, l: 4, v: 68 }];
console.log(interpret(score, [{ shift: 0.05, gain: 8, hold: 0.9 }], 0.5));
```

Pass one gesture per note in score order. Fold stored offsets into fractional steps first.
A missing gesture throws a KitTypeError. Keep the original for comparison.
See the [declarations](repo:kits/performer-kit/index.d.ts) and the offline piano example in `tools/performer/README.md`.
