# CommandKit

Give a button, keyboard shortcut and script the same action and undo history.

## Make a reversible change

A part owns its state. Its commands describe changes as data. Use the local name inside a part and the qualified name when calling it from outside.

```js
import { definePart, createEngine } from './kits/command-kit/index.mjs';

const lamp = definePart({
  name: 'lamp',
  state: { on: false },
  commands: {
    toggle: {
      doc: 'Switch the lamp on or off',
      does: ({ state }) => ({ set: { on: !state.on }, back: [['toggle', {}]] }),
    },
  },
});
const engine = createEngine({ parts: [lamp] });
engine.run('lamp:toggle', {});
console.log(engine.slices['lamp'].on); // true
engine.run('undo', {});
console.log(engine.slices['lamp'].on); // false
engine.close();
```

## Choose the next step

- Add a `can` function that returns `true` or a short reason to refuse the command. [ControlKit](../control-kit/SKILL.md) shows the reason as a tooltip.
- Use `createHelp(engine)` to search commands. To read an existing S88C registry, pass `createS88CommandAdapter(registry)` to `createHelp`. Refresh the adapter after adding commands and close both objects when finished.
- For document edits, Stellate's Ops library supports JSON paths, inverse operations and grouped undo.

[Command Graph](https://github.com/ftrain/command-graph) supplies the engine, replay, command discovery and state exploration.
