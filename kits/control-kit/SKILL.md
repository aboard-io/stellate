# ControlKit

Connect a form element to a command so it reflects changes from scripts, shortcuts and undo.

## Bind a toggle

The input schema determines the element. Booleans use buttons, enums use menus and bounded numbers use range inputs. The getter reads the current value from the engine.

```js
import { definePart, createEngine } from './kits/command-kit/index.mjs';
import { bindControl } from './kits/control-kit/index.mjs';

const mixer = definePart({
  name: 'mixer',
  state: { muted: false },
  commands: {
    mute: {
      doc: 'Mute this channel',
      input: { type: 'object', properties: { value: { type: 'boolean' } } },
      does: ({ state }, { value }) => ({
        set: { muted: value }, back: [['mute', { value: state.muted }]],
      }),
    },
  },
});
const graph = createEngine({ parts: [mixer] });
const binding = bindControl(graph, 'mixer:mute', {
  get: slices => slices['mixer'].muted,
  el: globalThis.document?.createElement('button') ?? new EventTarget(),
});
binding.set(true);
console.log(binding.meta.value); // true
binding.destroy();
graph.close();
```

In the browser, omit `el` to create a labeled button automatically. Append `binding.el` to your page and wait until the view closes to call `destroy()`. In Node, supply a test element or a `createElement` factory.

## Show why a control is unavailable

Read `binding.meta.reason`. The binding tests a different value so a command that refuses unchanged values can still be used. Supply `checkCan` for more complex constraints.

Use `await loadPlain()` in a browser for Stellate's Plain controls and icons. The audio pictures and Sketch drawing helpers come from Stellate's audio-visuals library.
