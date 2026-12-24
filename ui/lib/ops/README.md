# `@stellate88/ops` (`ui/lib/ops/`)

Zero-dependency immutable JSON-path operations (`set`, `splice`, `move`), structural-sharing `apply`/`invert`/`diff`, and a `createDocumentStore` wrapper with `dragId` gesture coalescing and undo/redo history. **License:** GPL-3.0-or-later.

## Quick start (Node 24 or Browser)

```js
import { createDocumentStore, set, insert } from './index.mjs';

const store = createDocumentStore({ bpm: 120, tracks: ['Kick'] });
store.dispatch(set(['bpm'], 124), { label: 'Tempo', dragId: 'drag1' });
store.dispatch(set(['bpm'], 128), { label: 'Tempo', dragId: 'drag1' }); // coalesced!
store.dispatch(insert(['tracks'], 1, 'Bass'), { label: 'Add Bass' });
store.undo(); // removes Bass
store.undo(); // bpm returns straight to 120
```

## Live demo
Open [`demo.html`](./demo.html).
