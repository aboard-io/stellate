# AudioKit

Choose a driver before writing playback code. A mock lets you check transport and meters in a browser or Node. A browser host connects an existing audio backend. The headless Node host runs the workstation’s C++ engine through WebAssembly.

## Check a stereo meter

```js
import { createAudioEngine, createMockHost } from './kits/audio-kit/index.mjs';

const engine = createAudioEngine(createMockHost());
try {
  await engine.start();
  const { metrics } = engine.renderBlocks(8);
  console.log(metrics.frames, metrics.peakDb.toFixed(1)); // 1024 -12.0
} finally {
  engine.dispose();
}
```

The mock produces a test tone during playback. Read `metrics.hasNaN` before trusting averages. Damaged stereo frames count toward duration but are excluded from RMS and DC offset.

## Render a song in Node

Replace the mock with `await createNodeHeadlessHost({ loadBanks: true })` and pass your song to `await engine.setSong(song)` before starting. The default rate is 48,000 Hz. Each block contains 128 frames by default.

Setting `loadBanks` to true loads samples and wavetables. Pass `['samples', 'tables', 'gm']` to include General MIDI. Browser hosts play live and do not support offline rendering.

The headless host uses the same [bank reader](../../tests/banks.mjs) interface as the workstation.
