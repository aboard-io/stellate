# `stellate88/surface` (`ui/lib/surface/`)

The arithmetic of a surface you zoom: where a camera stands, how it flies, and how folders of things are laid out. It draws nothing. Stellate's own page uses these files ([surface.js](../../surface.js), [surface-folders.js](../../surface-folders.js)). **License:** GPL-3.0-or-later.

- `camera.js`: `holdRect` (frame a rectangle), `zoomAtPoint` (zoom about the cursor), `flyTrajectory` (van Wijk and Nuij's smooth flight), `createWheelClassifier` (a mouse wheel or a trackpad), `isVisible`, `fitScaledBox`
- `layout.js`: `packStrips`, `packFolder`, `grid`, `buildTree`, `divide`
- `index.mjs`, `index.d.ts`: the module and its types

```js
import { holdRect, flyTrajectory } from './index.mjs';

const viewport = { width: 1200, height: 800 };
const from = { x: 0, y: 0, z: 1 };
const to = holdRect({ x: 4000, y: 900, w: 600, h: 400 }, viewport, { pad: 0.8 });
const flight = flyTrajectory(from, to, viewport);
flight.sample(0.5); // { x, y, z } half way, in flight.durationMs milliseconds in all
```

[demo.html](demo.html) lays out cards and flies between them.
