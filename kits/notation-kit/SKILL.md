# NotationKit

Engrave a phrase and locate the notes under a moving playhead.

```js
import { scorePage } from 'stellate88/notation-kit';
console.log(scorePage({notes:[{n:60,s:0,l:4}],steps:16}).abc);
```

Lengths and positions are sixteenth notes. Notes outside a phrase are rejected. Invalid input throws a typed SDK error. See the [declarations](repo:kits/notation-kit/index.d.ts) for units and ownership.
