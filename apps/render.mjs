import '../ui/s88engine.js';
import { createOfflineHost } from '../kits/audio-kit/index.mjs';
import { slice } from '../kits/sampling-kit/index.mjs';
const ready = fetch(new URL('../ui/s88engine.wasm', import.meta.url))
  .then((r) => r.arrayBuffer())
  .then((b) => S88Engine.of(b))
  .then((mod) => ({ host: createOfflineHost(mod), pieces: S88Engine.pieces(mod) }));
// A bank is only needed by samples. The deployment already contains it for the studio.
let library;
async function samples(pieces) {
  const base = new URL('../daw/', import.meta.url);
  const [meta, wav] = await Promise.all(
    ['samples.json', 'samples.wav'].map((path) => fetch(new URL(path, base))),
  );
  if (!meta.ok || !wav.ok) throw Error('Sample bank unavailable');
  return pieces.open({ lib: { json: await meta.text(), buf: new Uint8Array(await wav.arrayBuffer()) } });
}
self.onmessage = async ({ data: { id, project, key, velocity = 100 } }) => {
  try {
    const { host, pieces } = await ready;
    const sampled = project.tracks.some((t) => t.patch?.ops?.some((op) => op.type === 'SAMPLE'));
    if (sampled)
      library ??= samples(pieces).catch((e) => {
        library = null;
        throw e;
      });
    const read = await library;
    const call = (...args) =>
      read ? pieces.run(read, () => host.callSync(...args)) : host.callSync(...args);
    try {
      call('setSong', JSON.stringify(project));
      if (key != null) project.tracks.forEach((_, i) => call('noteOn', i, key, velocity));
      else call('play');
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
