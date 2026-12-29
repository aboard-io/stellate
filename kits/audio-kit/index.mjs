// Stellate 88 AudioKit — Layer 1 (MIT)
// Instantiable audio engine wrapper over the unified AudioHost contract.
// Zero window.S88 singleton requirement.
import { analyzeBuffer, createNodeHeadlessHost, createBrowserHost, createMockHost } from './hosts.mjs';

export { analyzeBuffer, createNodeHeadlessHost, createBrowserHost, createMockHost };

/** Composable JUCE-free C++17 static library tiers in CMakeLists.txt. */
export const CPP_TARGETS = Object.freeze([
  { id: 's88_musl_math', about: 'Vendored musl 1.2.5 transcendentals (MIT) for bit-exact native == WASM determinism.' },
  { id: 's88_dsp_core', about: 'Engine.h-free DSP primitives (Json, Eq, Filter, FilterLib, Bbd, Reverb, Antialias, Converter, Glottis, FmVoice).' },
  { id: 's88_micro', about: 'SPL DSP-88 bytecode verifier and VM (Micro.cpp, MicroFrame.cpp).' },
  { id: 's88_engine', about: 'Full synthesis, sequencing, mixing, physical modeling, Room, and speech engine.' },
]);

/** Create an isolated, instantiable AudioEngine over any AudioHost driver. */
export function createAudioEngine(host) {
  if (!host || typeof host.call !== 'function') {
    throw new TypeError('createAudioEngine requires a valid AudioHost');
  }
  return {
    host,
    kind: host.kind,
    sampleRate: host.sampleRate,
    blockSize: host.blockSize,
    call: (cmd, ...args) => host.call(cmd, ...args),
    start: () => host.start(),
    stop: () => host.stop(),
    setSong: song => host.call('setSong', typeof song === 'string' ? song : JSON.stringify(song)),
    noteOn: (track, note, vel = 100) => host.call('noteOn', track | 0, note | 0, vel | 0),
    noteOff: (track, note) => host.call('noteOff', track | 0, note | 0),
    sendMidi: (status, d1 = 0, d2 = 0, offset = 0) => host.sendMidi(status, d1, d2, offset),
    renderBlocks: (count, frames) => {
      if (typeof host.renderBlocks !== 'function') {
        throw new Error(`AudioHost (${host.kind}) does not support offline renderBlocks()`);
      }
      return host.renderBlocks(count, frames);
    },
    subscribeStatus: fn => host.subscribeStatus(fn),
    subscribeTaps: fn => host.subscribeTaps(fn),
    dispose: () => host.dispose(),
  };
}
