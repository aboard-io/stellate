# CommandKit (`command-kit`) — Layer 0 | Env: node, browser

Unified command runtime combining `ftrain/command-graph` (state, undo, replay, `explore`, `rehearse`, `createHelp`, `createHand`), `ui/lib/ops` (`createDocumentStore`), and explicit `createS88CommandAdapter(S88C)`.

## Import
- Repo: `import * as CommandKit from './kits/command-kit/index.mjs'`
- Subpath: `import * as CommandKit from 'stellate88/command-kit'`

## API
- **sync (engine):** `definePart(spec)`, `createEngine({ parts })`, `replay`, `createHelp(graph)`, `createHand`, `sheet(graph)`, `FaultError`
- **sync (proofs & checks):** `explore(parts, opts?)`, `fuzz`, `clashes(commands, opts?)`, `vouch(parts, opts?)`, `tour`, `pairs`, `follow`, `acts`, `stroll`, `smells`, `ratchet`, `planted`, `compare`, `asItems`, `keyOf`, `keyName`
- **async:** `rehearse({ stage, tasks, players })`
- **sync (ops & adapter):** `Ops`, `createDocumentStore`, `apply`, `applyAll`, `invert`, `invertAll`, `diff`, `equal`, `clone`, `get`, `set`, `splice`, `insert`, `remove`, `move`, `describe`, `createS88CommandAdapter(S88C, opts?)`

## Example
```js
import { definePart, createEngine, explore } from './kits/command-kit/index.mjs';
const lamp = definePart({
  name: 'lamp',
  state: { on: false },
  commands: {
    toggle: { doc: 'Toggle lamp', input: { type: 'object', properties: {} }, can: () => true,
      does: c => ({ set: { on: !c.state.on }, back: [['toggle', {}]] }) },
  },
});
explore([lamp]).whole;               // true
const e = createEngine({ parts: [lamp] });
e.run('lamp:toggle', {});
e.run('undo', {});                   // undo is a command, not e.undo()
```

## Invariants
- Undo and redo run via `engine.run('undo', {})` / `engine.run('redo', {})`.
- `clashes(commands, opts)` takes command entries (not parts) and returns `{ twice, stale }`.
- `vouch(parts, opts)` returns `{ whole, wrong }`. Only `adapter.mjs` may touch an explicitly passed `S88C` instance (never `window.S88`).
