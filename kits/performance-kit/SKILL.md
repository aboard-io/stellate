# PerformanceKit

Listen to MIDI and grade a live performance against a phrase.

```js
import { practice } from 'stellate88/performance-kit';
console.log(practice([{n:60,s:0,l:1}],60).press(60,20));
```

Tempo is in beats per minute. Release MIDI listeners when the view closes. Invalid input throws a typed SDK error. See the [declarations](repo:kits/performance-kit/index.d.ts) for units and ownership.
