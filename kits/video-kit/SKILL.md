# VideoKit

Send frame size, mode and timing commands to a VSE-88 backend.

## Inspect one frame request

```js
import { createVideoEngine, VIDEO_MODES, VIDEO_SPEC } from './kits/video-kit/index.mjs';

const host = { call: (command, ...args) => [command, ...args] };
const video = createVideoEngine(host);
const { width, height } = VIDEO_SPEC.presets.classic;
await video.setSize(width, height);
await video.setMode(VIDEO_MODES[0].id);
console.log(await video.renderFrame(1.5)); // ['renderFrame', 1.5]
video.dispose();
```

The example echoes commands. Replace the host with a backend that implements `setSize`, `setMode` and `renderFrame` to produce pixels. The wrapper forwards each return value unchanged.

Sizes round to whole pixels and must stay positive. Pass time in seconds. Use `classic` for 320 × 200 or `wide` for 384 × 216. The native engine is Stellate's `vse88` CMake target in `src/vse88/`.
