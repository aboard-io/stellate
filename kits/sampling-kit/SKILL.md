# SamplingKit

Capture bounded takes, trim them and play a sample across keys.

```js
import { playSample } from 'stellate88/sampling-kit';
console.log(playSample(new Float32Array(100),{note:72,root:60}).length);
```

Slices use sample frames with an exclusive end. A closed recorder refuses further writes. Invalid input throws a typed SDK error. See the [declarations](repo:kits/sampling-kit/index.d.ts) for units and ownership.
