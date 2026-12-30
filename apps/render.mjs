import '../ui/s88engine.js';
import { createOfflineHost } from '../kits/audio-kit/index.mjs';
import { slice } from '../kits/sampling-kit/index.mjs';
const ready = fetch(new URL('../ui/s88engine.wasm', import.meta.url))
  .then((r) => r.arrayBuffer())
  .then((b) => S88Engine.of(b))
  .then((mod) => createOfflineHost(mod));
self.onmessage = async ({ data: { id, project, key } }) => {
  try {
    const host = await ready;
    try {
      host.callSync('setSong', JSON.stringify(project));
      if (key != null) host.callSync('noteOn', 0, key, 100);
      else host.callSync('play');
      const frames = Math.round(
        48000 * (key != null ? 0.55 : (240 * project.sections[0].bars) / project.bpm),
      );
      const audio = host.renderBlocks(Math.ceil(frames / 128));
      const channels = [audio.left, audio.right].map((channel) => {
        const data = slice(channel, 0, frames);
        for (let i = 0; i < 960; i++) data[frames - 1 - i] *= i / 960;
        return data;
      });
      self.postMessage(
        { id, channels },
        channels.map((c) => c.buffer),
      );
    } finally {
      host.callSync('stop');
    }
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
