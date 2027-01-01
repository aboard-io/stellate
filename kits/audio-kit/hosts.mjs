/** @typedef {import('./hosts.d.ts').WasmModule} WasmModule */
// Stellate 88 AudioKit — Canonical AudioHost drivers (Node headless WASM, browser, mock).
// Zero static node:* imports so AudioKit imports cleanly in browsers too.
import { isNode, readBytes } from '../shared/assets.mjs';
import { hostCall, KitError, KitRangeError, KitTypeError } from '../shared/errors.mjs';
import { assertFiniteNumber, assertNonEmptyString, assertSafeInteger, readOptionalFields, zeroPos } from '../shared/validate.mjs';

/**
 * @typedef {import('./hosts.d.ts').AudioHostKind} AudioHostKind
 * @typedef {import('./hosts.d.ts').AudioBankName} AudioBankName
 * @typedef {import('./hosts.d.ts').AudioMetrics} AudioMetrics
 * @typedef {import('./hosts.d.ts').RenderedAudio} RenderedAudio
 * @typedef {import('./hosts.d.ts').AudioHost} AudioHost
 * @typedef {import('./hosts.d.ts').AudioHostStatus} AudioHostStatus
 * @typedef {import('./hosts.d.ts').NodeHeadlessHostOptions} NodeHeadlessHostOptions
 * @typedef {import('./hosts.d.ts').NodeHeadlessAudioHost} NodeHeadlessAudioHost
 * @typedef {import('./hosts.d.ts').BrowserBackend} BrowserBackend
 * @typedef {import('./hosts.d.ts').BrowserHostOptions} BrowserHostOptions
 * @typedef {import('./hosts.d.ts').MockCallRecord} MockCallRecord
 * @typedef {import('./hosts.d.ts').MockAudioHost} MockAudioHost
 * @typedef {import('./hosts.d.ts').MockHostHandlers} MockHostHandlers
 * @typedef {import('./hosts.d.ts').MockHostOptions} MockHostOptions
 */

/** @param {boolean} disposed */
function ensureHost(disposed) {
  if (disposed) throw new KitError('DISPOSED', 'host', 'AudioHost has been disposed.');
}

/** @param {number} blocks @param {number} frames */
function frameCount(blocks, frames) {
  const total = blocks * frames;
  // Two Float32 channels. Check the product before allocating either one.
  if (total > 128_000_000) {
    throw new KitRangeError('OUT_OF_RANGE', 'count',
      'Render at most 128 million stereo frames per call.');
  }
  return total;
}

/**
 * Parse and validate an engine status snapshot returned by WASM.
 * @param {unknown} raw
 * @returns {AudioHostStatus}
 */
function parseAudioHostStatus(raw) {
  const fields = readOptionalFields(raw, 'status', 'Audio host status');
  /** @type {AudioHostStatus['transport']} */
  let transport;
  const rawTransport = fields.get('transport');
  if (rawTransport !== undefined && typeof rawTransport === 'object' && rawTransport !== null && !Array.isArray(rawTransport)) {
    const tf = readOptionalFields(rawTransport, 'status.transport', 'Transport status');
    const playing = Boolean(tf.get('playing'));
    const bar = tf.get('bar');
    const step = tf.get('step');
    const bpm = tf.get('bpm');
    const mode = tf.get('mode');
    transport = {
      playing,
      ...(typeof bar === 'number' ? { bar } : {}),
      ...(typeof step === 'number' ? { step } : {}),
      ...(typeof bpm === 'number' ? { bpm } : {}),
      ...(typeof mode === 'string' ? { mode } : {}),
    };
  }
  const cpu = fields.get('cpu');
  const peakL = fields.get('peakL');
  const peakR = fields.get('peakR');
  return {
    ...(transport !== undefined ? { transport } : {}),
    ...(typeof cpu === 'number' ? { cpu } : {}),
    ...(typeof peakL === 'number' ? { peakL } : {}),
    ...(typeof peakR === 'number' ? { peakR } : {}),
  };
}

/** @type {Map<string, Promise<Uint8Array>>} */
const bankFileCache = new Map();

/**
 * Compute peak, RMS, dBFS, DC offset, clipping, and NaN/Inf flags for a stereo buffer.
 * Returns a fresh metrics object.
 * @param {Float32Array} left
 * @param {Float32Array} right
 * @returns {AudioMetrics}
 */
export function analyzeBuffer(left, right) {
  if (!(left instanceof Float32Array)) {
    throw new KitTypeError('INVALID_TYPE', 'left', 'Left channel must be a Float32Array.');
  }
  if (!(right instanceof Float32Array)) {
    throw new KitTypeError('INVALID_TYPE', 'right', 'Right channel must be a Float32Array.');
  }
  const n = Math.min(left.length, right.length);
  if (n === 0) {
    return { frames: 0, peak: 0, peakDb: -Infinity, rms: 0, rmsDb: -Infinity, dcOffset: 0, clipped: false, hasNaN: false };
  }
  let peak = 0;
  let sumSq = 0;
  let sum = 0;
  let valid = 0;
  let hasNaN = false;
  for (let i = 0; i < n; i++) {
    const l = left[i] ?? NaN;
    const r = right[i] ?? NaN;
    if (!Number.isFinite(l) || !Number.isFinite(r)) {
      hasNaN = true;
      continue;
    }
    const al = Math.abs(l);
    const ar = Math.abs(r);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
    valid++;
    sumSq += l * l + r * r;
    sum += l + r;
  }
  const rms = valid ? Math.sqrt(sumSq / (2 * valid)) : 0;
  const dcOffset = valid ? zeroPos(sum / (2 * valid)) : 0;
  const clipped = peak > 1.0001;
  /** @param {number} v */
  const toDb = v => (v > 0 ? 20 * Math.log10(v) : -Infinity);
  return { frames: n, peak, peakDb: toDb(peak), rms, rmsDb: toDb(rms), dcOffset, clipped, hasNaN };
}

/**
 * Boot the real Stellate C++ engine compiled to WebAssembly (ui/s88engine.{js,wasm}) inside Node.
 * Pass `loadBanks: true` (for `['samples', 'tables']`) or an explicit list like `['samples', 'tables', 'gm']`
 * to attach sample/wavetable/GM banks identically to `tests/banks.mjs`.
 * @param {NodeHeadlessHostOptions} [opts={}]
 * @returns {Promise<NodeHeadlessAudioHost>}
 */
export async function createNodeHeadlessHost(opts = {}) {
  if (!isNode) {
    throw new KitError('UNSUPPORTED_ENV', '', 'createNodeHeadlessHost() is only supported in Node.');
  }
  const safeOpts = readOptionalFields(opts, 'opts', 'Headless host options');
  const rawEngineDir = safeOpts.get('engineDir');
  if (rawEngineDir !== undefined && typeof rawEngineDir !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'opts.engineDir', 'opts.engineDir must be a string.');
  }
  const rawSampleRate = safeOpts.get('sampleRate');
  const sampleRate = rawSampleRate === undefined
    ? 48000
    : assertFiniteNumber(rawSampleRate, 'opts.sampleRate', 'Sample rate');
  if (sampleRate <= 0) {
    throw new KitRangeError('OUT_OF_RANGE', 'opts.sampleRate', 'Sample rate must be positive.');
  }
  const rawBlockSize = safeOpts.get('blockSize');
  const blockSize = rawBlockSize === undefined
    ? 128
    : Math.max(16, Math.min(512, Math.round(assertFiniteNumber(rawBlockSize, 'opts.blockSize', 'Block size'))));

  /** @type {AudioBankName[]} */
  const bankNames = [];
  const rawLoadBanks = safeOpts.get('loadBanks');
  if (rawLoadBanks === true) {
    bankNames.push('samples', 'tables');
  } else if (Array.isArray(rawLoadBanks)) {
    for (const [i, n] of rawLoadBanks.entries()) {
      if (n === 'samples' || n === 'tables' || n === 'gm') bankNames.push(n);
      else throw new KitTypeError('UNKNOWN_VALUE', `opts.loadBanks[${i}]`,
        'Choose samples, tables or gm.');
    }
  } else if (rawLoadBanks !== undefined && rawLoadBanks !== false) {
    throw new KitTypeError('INVALID_TYPE', 'opts.loadBanks', 'opts.loadBanks must be a boolean or bank name list.');
  }

  const [pathLib, modLib, urlLib] = await Promise.all([
    import('node:path'),
    import('node:module'),
    import('node:url'),
  ]);
  const defaultEngineDir = pathLib.resolve(pathLib.dirname(urlLib.fileURLToPath(import.meta.url)), '../../ui');
  const engineDir = pathLib.resolve(typeof rawEngineDir === 'string' && rawEngineDir ? rawEngineDir : defaultEngineDir);
  const req = modLib.createRequire(import.meta.url);
  /**
   * @typedef {{ open(b: unknown): unknown; run<T>(r: unknown, fn: () => T): T;
   *   feed(r: unknown): void }} Pieces
   * @typedef {{ wasmBinary: Uint8Array; print(): void; printErr(): void }} WasmOptions
   * @param {unknown} factory
   * @returns {factory is ((cfg: WasmOptions) => Promise<WasmModule>)
   *   & { pieces?: (m: WasmModule) => Pieces }}
   */
  function isFactory(factory) {
    return typeof factory === 'function'
      && (!('pieces' in factory) || typeof factory.pieces === 'function');
  }
  const S88Engine = await hostCall('opts.engineDir',
    () => req(pathLib.join(engineDir, 's88engine.js')));
  if (!isFactory(S88Engine)) {
    throw new KitTypeError('INVALID_FORMAT', 'opts.engineDir', 'Expected an engine factory.');
  }
  const wasmBinary = await readBytes(urlLib.pathToFileURL(pathLib.join(engineDir, 's88engine.wasm')));
  const mod = await hostCall('engine', () => S88Engine({ wasmBinary, print() {}, printErr() {} }));
  mod._s88_init(sampleRate, blockSize);

  if (bankNames.length && typeof S88Engine.pieces === 'function') {
    /** @param {string} fullPath */
    const readCached = async fullPath => {
      let pending = bankFileCache.get(fullPath);
      if (!pending) {
        pending = readBytes(urlLib.pathToFileURL(fullPath));
        bankFileCache.set(fullPath, pending);
        pending.catch(() => bankFileCache.delete(fullPath));
      }
      return pending;
    };
    /** @param {AudioBankName} name @param {string} ext */
    async function loadPair(name, ext) {
      if (!bankNames.includes(name)) return false;
      const base = pathLib.join(engineDir, name === 'gm' ? 'cards' : '', name);
      const [json, buf] = await Promise.all([readCached(base + '.json'), readCached(base + ext)]);
      return { json: new TextDecoder().decode(json), buf };
    }
    const [lib, tables, gm] = await Promise.all([
      loadPair('samples', '.wav'), loadPair('tables', '.wav'), loadPair('gm', '.bin'),
    ]);
    const P = S88Engine.pieces(mod);
    const read = P.open({ lib, tables, cards: gm ? [{ name: 'GM', ...gm }] : [] });
    const origCall = mod._s88_call;
    const origStatus = mod._s88_status;
    mod._s88_call = (cmd, args) => P.run(read, () => origCall(cmd, args));
    mod._s88_status = tape => {
      const r = origStatus(tape);
      P.feed(read);
      return r;
    };
  }

  return offline(mod,sampleRate,blockSize,bankNames,'node-headless');
}

/** Bind an isolated instance in a browser worker. No audio device or sample banks required.
 * @type {typeof import('./hosts.d.ts').createOfflineHost} */
export const createOfflineHost = function(mod,sampleRate=48000,blockSize=128) {
  assertSafeInteger(sampleRate,8000,192000,'sampleRate','Sample rate');
  assertSafeInteger(blockSize,1,2048,'blockSize','Frames per block');
  if(!mod || typeof mod._s88_init!=='function') throw new KitTypeError('INVALID_TYPE','mod','Expected a Stellate engine instance.');
  mod._s88_init(sampleRate,blockSize);
  return offline(mod,sampleRate,blockSize,[],'wasm-offline');
};

/** @template {'node-headless'|'wasm-offline'} K
 * @param {WasmModule} mod @param {number} sampleRate @param {number} blockSize
 * @param {AudioBankName[]} bankNames @param {K} kind
 * @returns {import('./hosts.d.ts').OfflineAudioHost<K>} */
function offline(mod,sampleRate,blockSize,bankNames,kind) {
  let disposed = false;
  /** @type {Set<(status: unknown) => void>} */
  const statusListeners = new Set();
  /** @type {Set<(bytes: Uint8Array, len: number) => void>} */
  const tapListeners = new Set();

  /** @param {string} s */
  const allocStr = s => {
    const n = mod.lengthBytesUTF8(s) + 1;
    const p = mod._malloc(n);
    mod.stringToUTF8(s, p, n);
    return p;
  };
  /** @param {string} cmd @param {...unknown} args */
  const callSync = (cmd, ...args) => {
    if (disposed) throw new KitError('DISPOSED', 'host', 'AudioHost has been disposed.');
    assertNonEmptyString(cmd, 'cmd', 'Audio command');
    const json = JSON.stringify(args);
    const a = allocStr(cmd);
    const b = allocStr(json);
    try {
      const text = mod.UTF8ToString(mod._s88_call(a, b));
      /** @type {unknown} */
      const parsed = JSON.parse(text);
      return parsed;
    } finally {
      mod._free(a);
      mod._free(b);
    }
  };

  return {
    kind,
    sampleRate,
    blockSize,
    banksLoaded: Object.freeze([...bankNames]),
    call: async (cmd, ...args) => callSync(cmd, ...args),
    callSync,
    status(tape = 0) {
      ensureHost(disposed);
      /** @type {unknown} */
      const parsed = JSON.parse(mod.UTF8ToString(mod._s88_status(tape ? 1 : 0)));
      return parseAudioHostStatus(parsed);
    },
    start: async () => { callSync('play'); },
    stop: async () => { callSync('stop'); },
    sendMidi(status, d1 = 0, d2 = 0, offset = 0) {
      ensureHost(disposed);
      const s = assertSafeInteger(status, 128, 255, 'status', 'MIDI status');
      const a = assertSafeInteger(d1, 0, 127, 'd1', 'MIDI data1');
      const b = assertSafeInteger(d2, 0, 127, 'd2', 'MIDI data2');
      const o = assertSafeInteger(offset, 0, 0x7fffffff, 'offset', 'MIDI frame offset');
      mod._s88_midi(o | 0, s & 0xff, a & 0x7f, b & 0x7f);
    },
    renderBlock(frames = blockSize) {
      ensureHost(disposed);
      const n = Math.max(1, Math.min(blockSize, Math.round(assertFiniteNumber(frames, 'frames', 'Frame count'))));
      mod._s88_process(n);
      const lBase = mod._s88_out_left() >> 2;
      const rBase = mod._s88_out_right() >> 2;
      const left = new Float32Array(mod.HEAPF32.subarray(lBase, lBase + n));
      const right = new Float32Array(mod.HEAPF32.subarray(rBase, rBase + n));
      return { left, right };
    },
    renderBlocks(count, frames = blockSize) {
      ensureHost(disposed);
      const nBlocks = assertSafeInteger(count, 0, 1_000_000, 'count', 'Block count');
      const n = Math.max(1, Math.min(blockSize, Math.round(assertFiniteNumber(frames, 'frames', 'Frame count'))));
      const total = frameCount(nBlocks, n);
      const left = new Float32Array(total);
      const right = new Float32Array(total);
      for (let b = 0; b < nBlocks; b++) {
        mod._s88_process(n);
        const lBase = mod._s88_out_left() >> 2;
        const rBase = mod._s88_out_right() >> 2;
        const off = b * n;
        left.set(mod.HEAPF32.subarray(lBase, lBase + n), off);
        right.set(mod.HEAPF32.subarray(rBase, rBase + n), off);
      }
      return { left, right, metrics: analyzeBuffer(left, right) };
    },
    subscribeStatus(fn) {
      ensureHost(disposed);
      if (typeof fn !== 'function') throw new KitTypeError('INVALID_TYPE', 'fn', 'Status listener must be a function.');
      statusListeners.add(fn);
      return () => { statusListeners.delete(fn); };
    },
    subscribeTaps(fn) {
      ensureHost(disposed);
      if (typeof fn !== 'function') throw new KitTypeError('INVALID_TYPE', 'fn', 'Tap listener must be a function.');
      tapListeners.add(fn);
      return () => { tapListeners.delete(fn); };
    },
    dispose() {
      disposed = true;
      statusListeners.clear();
      tapListeners.clear();
    },
  };
}

/**
 * Wrap an existing browser backend (S88Web AudioWorklet or native plug-in bridge) in the AudioHost contract.
 * @param {BrowserBackend} backend
 * @param {BrowserHostOptions} [opts={}]
 * @returns {AudioHost}
 */
export function createBrowserHost(backend, opts = {}) {
  if (!backend || typeof backend !== 'object' || typeof backend.call !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'backend', 'createBrowserHost requires a backend object with .call(cmd, ...args).');
  }
  if (backend.addEventListener && typeof backend.removeEventListener !== 'function') {
    throw new KitTypeError('MISSING_FIELD', 'backend.removeEventListener',
      'A backend that subscribes must also unsubscribe.');
  }
  const safeOpts = readOptionalFields(opts, 'opts', 'Browser host options');
  const rawSampleRate = safeOpts.get('sampleRate');
  const sampleRate = rawSampleRate === undefined
    ? 48000
    : assertFiniteNumber(rawSampleRate, 'opts.sampleRate', 'Sample rate');
  if (sampleRate <= 0) throw new KitRangeError('OUT_OF_RANGE', 'opts.sampleRate', 'Sample rate must be positive.');
  const rawBlockSize = safeOpts.get('blockSize');
  const blockSize = rawBlockSize === undefined
    ? 128
    : assertSafeInteger(rawBlockSize, 1, 16384, 'opts.blockSize', 'Block size');

  const hasNativeBridge = typeof globalThis !== 'undefined'
    && Boolean(Reflect.get(globalThis, '__S88_APP__'));
  const rawKind = safeOpts.get('kind');
  /** @type {AudioHostKind} */
  let kind;
  if (rawKind === undefined) {
    kind = hasNativeBridge ? 'native-app' : 'web-worklet';
  } else if (rawKind === 'web-worklet' || rawKind === 'native-app' || rawKind === 'node-headless' || rawKind === 'mock') {
    kind = rawKind;
  } else {
    throw new KitTypeError('UNKNOWN_VALUE', 'opts.kind', `Unknown AudioHost kind "${String(rawKind)}".`);
  }

  let disposed = false;
  /** @type {Set<(status: unknown) => void>} */
  const statusListeners = new Set();
  /** @type {Set<(bytes: Uint8Array, len: number) => void>} */
  const tapListeners = new Set();
  return {
    kind,
    sampleRate,
    blockSize,
    call: async (cmd, ...args) => {
      ensureHost(disposed);
      assertNonEmptyString(cmd, 'cmd', 'Audio command');
      return hostCall('backend.call', () => backend.call(cmd, ...args));
    },
    start: async () => {
      ensureHost(disposed);
      await hostCall('backend.start', () => backend.start ? backend.start() : backend.call('play'));
    },
    stop: async () => {
      ensureHost(disposed);
      await hostCall('backend.stop', () => backend.call('stop'));
    },
    sendMidi(status, d1 = 0, d2 = 0, offset = 0) {
      ensureHost(disposed);
      const s = assertSafeInteger(status, 128, 255, 'status', 'MIDI status');
      const a = assertSafeInteger(d1, 0, 127, 'd1', 'MIDI data1');
      const b = assertSafeInteger(d2, 0, 127, 'd2', 'MIDI data2');
      assertSafeInteger(offset, 0, 0x7fffffff, 'offset', 'MIDI frame offset');
      if (typeof backend.midi !== 'function') {
        throw new KitError('UNSUPPORTED_OPERATION', 'backend.midi', 'Backend cannot receive MIDI.');
      }
      backend.midi(s, a, b);
    },
    subscribeStatus(fn) {
      ensureHost(disposed);
      if (typeof fn !== 'function') throw new KitTypeError('INVALID_TYPE', 'fn', 'Status listener must be a function.');
      if (typeof backend.addEventListener === 'function') {
        backend.addEventListener('s88status', fn);
        statusListeners.add(fn);
        return () => {
          if (statusListeners.delete(fn)) backend.removeEventListener?.('s88status', fn);
        };
      }
      return () => { statusListeners.delete(fn); };
    },
    subscribeTaps(fn) {
      ensureHost(disposed);
      if (typeof fn !== 'function') throw new KitTypeError('INVALID_TYPE', 'fn', 'Tap listener must be a function.');
      tapListeners.add(fn);
      return () => { tapListeners.delete(fn); };
    },
    dispose() {
      disposed = true;
      for (const fn of statusListeners) backend.removeEventListener?.('s88status', fn);
      statusListeners.clear();
      tapListeners.clear();
    },
  };
}

/**
 * Lightweight deterministic mock AudioHost for pure Node tests without WASM.
 * @param {MockHostHandlers} [handlers={}]
 * @param {MockHostOptions} [opts={}]
 * @returns {MockAudioHost}
 */
export function createMockHost(handlers = {}, opts = {}) {
  const safeHandlers = readOptionalFields(handlers, 'handlers', 'Mock handlers');
  for (const [name, fn] of safeHandlers.entries()) {
    if (typeof fn !== 'function') {
      throw new KitTypeError('INVALID_TYPE', 'handlers.' + name, 'Expected a command handler.');
    }
  }
  const safeOpts = readOptionalFields(opts, 'opts', 'Mock host options');
  const rawSampleRate = safeOpts.get('sampleRate');
  const sampleRate = rawSampleRate === undefined
    ? 48000
    : assertFiniteNumber(rawSampleRate, 'opts.sampleRate', 'Sample rate');
  if (sampleRate <= 0) throw new KitRangeError('OUT_OF_RANGE', 'opts.sampleRate', 'Sample rate must be positive.');
  const rawBlockSize = safeOpts.get('blockSize');
  const blockSize = rawBlockSize === undefined
    ? 128
    : assertSafeInteger(rawBlockSize, 1, 16384, 'opts.blockSize', 'Block size');

  /** @type {MockCallRecord[]} */
  const log = [];
  let running = false;
  let disposed = false;
  /** @type {Set<(status: unknown) => void>} */
  const statusListeners = new Set();
  /** @type {Set<(bytes: Uint8Array, len: number) => void>} */
  const tapListeners = new Set();
  return {
    kind: /** @type {const} */ ('mock'),
    sampleRate,
    blockSize,
    get log() { return log.map(entry => ({ cmd: entry.cmd, args: [...entry.args] })); },
    call: async (cmd, ...args) => {
      ensureHost(disposed);
      assertNonEmptyString(cmd, 'cmd', 'Audio command');
      log.push({ cmd, args: [...args] });
      const handler = safeHandlers.get(cmd);
      return typeof handler === 'function'
        ? hostCall('handlers.' + cmd, () => Reflect.apply(handler, undefined, args))
        : true;
    },
    start: async () => {
      ensureHost(disposed);
      running = true;
      log.push({ cmd: 'start', args: [] });
    },
    stop: async () => {
      ensureHost(disposed);
      running = false;
      log.push({ cmd: 'stop', args: [] });
    },
    sendMidi(status, d1 = 0, d2 = 0, offset = 0) {
      ensureHost(disposed);
      const s = assertSafeInteger(status, 128, 255, 'status', 'MIDI status');
      const a = assertSafeInteger(d1, 0, 127, 'd1', 'MIDI data1');
      const b = assertSafeInteger(d2, 0, 127, 'd2', 'MIDI data2');
      assertSafeInteger(offset, 0, 0x7fffffff, 'offset', 'MIDI frame offset');
      log.push({ cmd: 'midi', args: [s, a, b] });
    },
    renderBlocks(count, frames = blockSize) {
      ensureHost(disposed);
      const nBlocks = assertSafeInteger(count, 0, 1_000_000, 'count', 'Block count');
      const nFrames = assertSafeInteger(Math.round(assertFiniteNumber(frames, 'frames', 'Frame count')), 1, 16384, 'frames', 'Frame count');
      const total = frameCount(nBlocks, nFrames);
      const left = new Float32Array(total);
      const right = new Float32Array(total);
      if (running) {
        for (let i = 0; i < total; i++) {
          const s = 0.25 * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
          left[i] = s;
          right[i] = s;
        }
      }
      return { left, right, metrics: analyzeBuffer(left, right) };
    },
    subscribeStatus(fn) {
      ensureHost(disposed);
      if (typeof fn !== 'function') throw new KitTypeError('INVALID_TYPE', 'fn', 'Status listener must be a function.');
      statusListeners.add(fn);
      return () => { statusListeners.delete(fn); };
    },
    subscribeTaps(fn) {
      ensureHost(disposed);
      if (typeof fn !== 'function') throw new KitTypeError('INVALID_TYPE', 'fn', 'Tap listener must be a function.');
      tapListeners.add(fn);
      return () => { tapListeners.delete(fn); };
    },
    dispose() {
      disposed = true;
      running = false;
      statusListeners.clear();
      tapListeners.clear();
    },
  };
}
