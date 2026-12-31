import '../ui/s88engine.js';
import { createOfflineHost } from '../kits/audio-kit/index.mjs';
import { slice } from '../kits/sampling-kit/index.mjs';
/** @param {Float32Array} data @returns {data is Float32Array<ArrayBuffer>} */
function transferable(data) {
  return data.buffer instanceof ArrayBuffer;
}
const ready = fetch(new URL('../ui/s88engine.wasm', import.meta.url))
  .then((r) => r.arrayBuffer())
  .then((b) => S88Engine.of(b))
  .then((mod) => ({ host: createOfflineHost(mod), pieces: S88Engine.pieces(mod) }));
// A bank is only needed by samples. The deployment already contains it for the studio.
/** @type {ReturnType<typeof samples>|null} */
let library;
/** @param {import('./contracts.js').Pieces} pieces */
async function samples(pieces) {
  const base = new URL('../daw/', import.meta.url);
  const [meta, wav] = await Promise.all(
    [fetch(new URL('samples.json', base)), fetch(new URL('samples.wav', base))],
  );
  if (!meta.ok || !wav.ok) throw Error('Sample bank unavailable');
  return pieces.open({ lib: { json: await meta.text(), buf: new Uint8Array(await wav.arrayBuffer()) } });
}
/** @param {MessageEvent<import('./contracts.js').Request>} event */
self.onmessage = async ({ data: { id, project, key, velocity = 100 } }) => {
  try {
    const { host, pieces } = await ready;
    const sampled = project.tracks.some(({patch}) => Array.isArray(patch?.ops) && patch.ops.some(op => op.type === 'SAMPLE'));
    if (sampled)
      library ??= samples(pieces).catch((e) => {
        library = null;
        throw e;
      });
    const read = await library;
    /** @param {Parameters<typeof host.callSync>} args */
    const call = (...args) =>
      read ? pieces.run(read, () => host.callSync(...args)) : host.callSync(...args);
    try {
      call('setSong', JSON.stringify(project), 1);
      if (key != null) project.tracks.forEach((_, i) => call('noteOn', i, key, velocity));
      else call('play');
      if (!project.sections[0]) throw Error("Missing section");
      const frames = Math.round(
        48000 * (key != null ? 0.55 : (240 * project.sections[0].bars) / project.bpm),
      );
      const audio = host.renderBlocks(Math.ceil(frames / 128));
      /** @param {Float32Array} channel */
      function fade(channel) {
        const data = slice(channel, 0, frames);
        for (let i = 0; i < 960; i++) data[frames - 1 - i] = (data[frames - 1 - i] ?? 0) * (i / 960);
        return transferable(data) ? data : data.slice();
      }
      /** @type {import('./contracts.js').Stereo} */
      const channels = [fade(audio.left), fade(audio.right)];
      self.postMessage(
        { id, channels },
        { transfer: channels.map((c) => c.buffer) },
      );
    } finally {
      host.callSync('stop');
    }
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
