# CompositionKit

Arrange phrases and turn tracks into an editable studio song.

```js
import { arrange } from 'stellate88/composition-kit';
console.log(arrange([{notes:[{n:60,s:0,l:4}],steps:16}]));
```

A section must contain each complete note. Invalid input throws a typed SDK error. See the [declarations](repo:kits/composition-kit/index.d.ts) for units and ownership.

## Arrange a maqam

```js
import { maqam, ensemble, form } from 'stellate88/composition-kit';
const m = maqam('bayati',62);
const line = m.path('resolve').map((d,i) => ({s:2*i,n:m.key(d),v:84,l:2}));
const [reply] = ensemble(line,16,[{role:'answer',count:2,delay:1}]);
const plan = form([{name:'Call',bars:1,cycle:'maqsum'},{name:'Return',repeat:0}]);
console.log(m.tuning,reply,plan.sections[0]?.hits);
```

Use zero-based degrees. On tuned tracks use key(), leaving the cents to the song.
For a pitch preview use pitch(). The paths give short starting phrases from
Stellate's theory records. Use the mode's rests and your ear to develop them.
A rhythm hit's n selects a row in the cycle. Map row names to the pads of your kit.
Incomplete cycles throw an error. The full editable example is in
`tools/compose/silk-window.mjs`. Run with Node and add `--solo` to isolate the qanun.
