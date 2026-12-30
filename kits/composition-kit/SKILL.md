# CompositionKit

Arrange phrases and turn tracks into an editable studio song.

```js
import { arrange } from 'stellate88/composition-kit';
console.log(arrange([{notes:[{n:60,s:0,l:4}],steps:16}]));
```

A section must contain each complete note. Invalid input throws a typed SDK error. See the [declarations](repo:kits/composition-kit/index.d.ts) for units and ownership.
