// Stellate 88 AudioKit — Layer 1 (MIT)
// Instantiable audio engine wrapper over the unified AudioHost contract.
// Zero window.S88 singleton requirement.
import { analyzeBuffer, createOfflineHost, createNodeHeadlessHost, createBrowserHost, createMockHost } from './hosts.mjs';
import { hostCall, KitError, KitTypeError } from '../shared/errors.mjs';
import { assertAcyclic, assertSafeInteger, assertNonEmptyString, assertObject, deepFreeze } from '../shared/validate.mjs';

export { analyzeBuffer, createOfflineHost, createNodeHeadlessHost, createBrowserHost, createMockHost };

/**
 * @typedef {import('./hosts.d.ts').AudioHost} AudioHost
 * @typedef {import('./index.d.ts').AudioEngine} AudioEngine
 * @typedef {import('./index.d.ts').CppTargetDescriptor} CppTargetDescriptor
 */

/**
 * Composable JUCE-free C++17 static library tiers in CMakeLists.txt (deeply frozen).
 * @type {readonly CppTargetDescriptor[]}
 */
export const CPP_TARGETS = deepFreeze([
  { id: 's88_musl_math', about: 'Vendored musl 1.2.5 transcendentals (MIT) for bit-exact native == WASM determinism.' },
  { id: 's88_dsp_core', about: 'Engine.h-free DSP primitives (Json, Eq, Filter, FilterLib, Bbd, Reverb, Antialias, Converter, Glottis, FmVoice).' },
  { id: 's88_micro', about: 'SPL DSP-88 bytecode verifier and VM (Micro.cpp, MicroFrame.cpp).' },
  { id: 's88_engine', about: 'Full synthesis, sequencing, mixing, physical modeling, Room, and speech engine.' },
]);

/**
 * Create an isolated, instantiable AudioEngine over any AudioHost driver.
 * @param {AudioHost} host
 * @returns {AudioEngine}
 */
export function createAudioEngine(host) {
  if (!host || typeof host !== 'object' || typeof host.call !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'host', 'createAudioEngine requires a valid AudioHost with .call().');
  }
  let disposed = false;
  const ensureOpen = () => {
    if (disposed) throw new KitError('DISPOSED', 'engine', 'AudioEngine has been disposed.');
  };
  return {
    host,
    kind: host.kind,
    sampleRate: host.sampleRate,
    blockSize: host.blockSize,
    call: async (cmd, ...args) => {
      ensureOpen();
      assertNonEmptyString(cmd, 'cmd', 'Audio command');
      return hostCall('host.call', () => host.call(cmd, ...args));
    },
    start: async () => {
      ensureOpen();
      return hostCall('host.start', () => host.start());
    },
    stop: async () => {
      ensureOpen();
      return hostCall('host.stop', () => host.stop());
    },
    setSong: async song => {
      ensureOpen();
      if (typeof song === 'string') return hostCall('host.call', () => host.call('setSong', song, 1));
      assertObject(song, 'song', 'Song');
      assertAcyclic(song, 'song');
      let json;
      try {
        json = JSON.stringify(song);
      } catch (cause) {
        throw new KitTypeError('INVALID_FORMAT', 'song', 'Song must be JSON.', { cause });
      }
      return hostCall('host.setSong', () => host.call('setSong', json, 1));
    },
    noteOn: async (track, note, vel = 100) => {
      ensureOpen();
      const t = assertSafeInteger(track, 0, 0x7fffffff, 'track', 'Track index');
      const n = assertSafeInteger(note, 0, 127, 'note', 'MIDI note');
      const v = assertSafeInteger(vel, 0, 127, 'vel', 'Velocity');
      return hostCall('host.call', () => host.call('noteOn', t, n, v));
    },
    noteOff: async (track, note) => {
      ensureOpen();
      const t = assertSafeInteger(track, 0, 0x7fffffff, 'track', 'Track index');
      const n = assertSafeInteger(note, 0, 127, 'note', 'MIDI note');
      return hostCall('host.call', () => host.call('noteOff', t, n));
    },
    sendMidi: (status, d1 = 0, d2 = 0, offset = 0) => {
      ensureOpen();
      const s = assertSafeInteger(status, 128, 255, 'status', 'MIDI status');
      const a = assertSafeInteger(d1, 0, 127, 'd1', 'MIDI data1');
      const b = assertSafeInteger(d2, 0, 127, 'd2', 'MIDI data2');
      const o = assertSafeInteger(offset, 0, 0x7fffffff, 'offset', 'MIDI frame offset');
      host.sendMidi(s, a, b, o);
    },
    renderBlocks: (count, frames) => {
      ensureOpen();
      if (typeof host.renderBlocks !== 'function') {
        throw new KitError('UNSUPPORTED_OPERATION', 'host.renderBlocks', `AudioHost (${host.kind}) does not support offline renderBlocks().`);
      }
      return host.renderBlocks(count, frames);
    },
    subscribeStatus: fn => {
      ensureOpen();
      if (typeof fn !== 'function') throw new KitTypeError('INVALID_TYPE', 'fn', 'Status subscriber must be a function.');
      return host.subscribeStatus(fn);
    },
    subscribeTaps: fn => {
      ensureOpen();
      if (typeof fn !== 'function') throw new KitTypeError('INVALID_TYPE', 'fn', 'Tap subscriber must be a function.');
      return host.subscribeTaps(fn);
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      host.dispose();
    },
  };
}
