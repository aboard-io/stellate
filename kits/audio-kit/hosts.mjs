// Stellate 88 AudioKit — Canonical AudioHost drivers (Node headless WASM, browser, mock).
// Zero static node:* imports so AudioKit imports cleanly in browsers too.
const IS_NODE = typeof process !== 'undefined' && !!process.versions?.node;
const NODE_FS = 'node:fs';
const NODE_PATH = 'node:path';
const NODE_MODULE = 'node:module';
const NODE_URL = 'node:url';

/** Module-level bank file cache so repeated headless runs don't re-read large WAV/BIN banks. */
const bankFileCache = new Map();

/** Compute peak, RMS, dBFS, DC offset, clipping, and NaN/Inf flags for a stereo buffer. */
export function analyzeBuffer(left, right) {
  const n = Math.min(left?.length || 0, right?.length || 0);
  if (n === 0) {
    return { frames: 0, peak: 0, peakDb: -Infinity, rms: 0, rmsDb: -Infinity, dcOffset: 0, clipped: false, hasNaN: false };
  }
  let peak = 0;
  let sumSq = 0;
  let sum = 0;
  let clipped = false;
  let hasNaN = false;
  for (let i = 0; i < n; i++) {
    const l = left[i];
    const r = right[i];
    if (!Number.isFinite(l) || !Number.isFinite(r)) {
      hasNaN = true;
      continue;
    }
    const al = Math.abs(l);
    const ar = Math.abs(r);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
    if (al > 1.0001 || ar > 1.0001) clipped = true;
    sumSq += l * l + r * r;
    sum += l + r;
  }
  const rms = Math.sqrt(sumSq / (2 * n));
  const dcOffset = sum / (2 * n);
  const toDb = v => (v > 0 ? 20 * Math.log10(v) : -Infinity);
  return { frames: n, peak, peakDb: toDb(peak), rms, rmsDb: toDb(rms), dcOffset, clipped, hasNaN };
}

/**
 * Boot the real Stellate C++ engine compiled to WebAssembly (ui/s88engine.{js,wasm}) inside Node.
 * Pass `loadBanks: true` (for `['samples', 'tables']`) or an explicit list like `['samples', 'tables', 'gm']`
 * to attach sample/wavetable/GM banks identically to `tests/banks.mjs`.
 */
export async function createNodeHeadlessHost(opts = {}) {
  if (!IS_NODE) {
    throw new Error('createNodeHeadlessHost() is only supported in Node');
  }
  const [fs, path, modLib, urlLib] = await Promise.all([
    import(NODE_FS),
    import(NODE_PATH),
    import(NODE_MODULE),
    import(NODE_URL),
  ]);
  const defaultEngineDir = path.resolve(path.dirname(urlLib.fileURLToPath(import.meta.url)), '../../ui');
  const engineDir = path.resolve(opts.engineDir || defaultEngineDir);
  const sampleRate = Number(opts.sampleRate || 48000);
  const blockSize = Math.max(16, Math.min(512, Math.round(Number(opts.blockSize || 128))));
  const req = modLib.createRequire(import.meta.url);
  const S88Engine = req(path.join(engineDir, 's88engine.js'));
  const wasmBinary = fs.readFileSync(path.join(engineDir, 's88engine.wasm'));
  const mod = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  mod._s88_init(sampleRate, blockSize);

  const bankNames = opts.loadBanks === true
    ? ['samples', 'tables']
    : Array.isArray(opts.loadBanks)
      ? opts.loadBanks.filter(n => n === 'samples' || n === 'tables' || n === 'gm')
      : [];

  if (bankNames.length && typeof S88Engine.pieces === 'function') {
    const readCached = fullPath => {
      if (!bankFileCache.has(fullPath)) bankFileCache.set(fullPath, fs.readFileSync(fullPath));
      return bankFileCache.get(fullPath);
    };
    const has = n => bankNames.includes(n);
    const dirOf = n => (n === 'gm' ? 'cards' : '');
    const loadPair = (n, ext) => ({
      json: readCached(path.join(engineDir, dirOf(n), `${n}.json`)).toString('utf8'),
      buf: readCached(path.join(engineDir, dirOf(n), `${n}${ext}`)),
    });
    const P = S88Engine.pieces(mod);
    const read = P.open({
      lib: has('samples') ? loadPair('samples', '.wav') : false,
      tables: has('tables') ? loadPair('tables', '.wav') : false,
      cards: has('gm') ? [{ name: 'GM', ...loadPair('gm', '.bin') }] : [],
    });
    const origCall = mod._s88_call;
    const origStatus = mod._s88_status;
    mod._s88_call = (cmd, args) => P.run(read, () => origCall(cmd, args));
    mod._s88_status = tape => {
      const r = origStatus(tape);
      P.feed(read);
      return r;
    };
  }

  let disposed = false;
  const statusListeners = new Set();
  const tapListeners = new Set();

  const allocStr = s => {
    const n = mod.lengthBytesUTF8(s) + 1;
    const p = mod._malloc(n);
    mod.stringToUTF8(s, p, n);
    return p;
  };
  const callSync = (cmd, ...args) => {
    if (disposed) throw new Error('AudioHost has been disposed');
    const a = allocStr(String(cmd));
    const b = allocStr(JSON.stringify(args));
    try {
      const text = mod.UTF8ToString(mod._s88_call(a, b));
      return JSON.parse(text);
    } finally {
      mod._free(a);
      mod._free(b);
    }
  };

  return {
    kind: /** @type {const} */ ('node-headless'),
    sampleRate,
    blockSize,
    banksLoaded: Object.freeze([...bankNames]),
    call: async (cmd, ...args) => callSync(cmd, ...args),
    callSync,
    status(tape = 0) {
      if (disposed) throw new Error('AudioHost has been disposed');
      return JSON.parse(mod.UTF8ToString(mod._s88_status(tape ? 1 : 0)));
    },
    start: async () => { callSync('play'); },
    stop: async () => { callSync('stop'); },
    sendMidi(status, d1 = 0, d2 = 0, offset = 0) {
      if (disposed) return;
      mod._s88_midi(offset | 0, status & 0xff, d1 & 0x7f, d2 & 0x7f);
    },
    renderBlock(frames = blockSize) {
      if (disposed) throw new Error('AudioHost has been disposed');
      const n = Math.max(1, Math.min(blockSize, Math.round(frames)));
      mod._s88_process(n);
      const lBase = mod._s88_out_left() >> 2;
      const rBase = mod._s88_out_right() >> 2;
      const left = new Float32Array(mod.HEAPF32.subarray(lBase, lBase + n));
      const right = new Float32Array(mod.HEAPF32.subarray(rBase, rBase + n));
      return { left, right };
    },
    renderBlocks(count, frames = blockSize) {
      const nBlocks = Math.max(0, Math.round(Number(count) || 0));
      const n = Math.max(1, Math.min(blockSize, Math.round(frames)));
      const total = nBlocks * n;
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
      statusListeners.add(fn);
      return () => { statusListeners.delete(fn); };
    },
    subscribeTaps(fn) {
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

/** Wrap an existing browser backend (S88Web AudioWorklet or JUCE webview bridge) in the AudioHost contract. */
export function createBrowserHost(backend, opts = {}) {
  if (!backend || typeof backend.call !== 'function') {
    throw new TypeError('createBrowserHost requires a backend object with .call(cmd, ...args)');
  }
  const statusListeners = new Set();
  const tapListeners = new Set();
  return {
    kind: /** @type {const} */ (opts.kind || (typeof globalThis !== 'undefined' && /** @type {any} */ (globalThis).__JUCE__ ? 'native-juce' : 'web-worklet')),
    sampleRate: Number(opts.sampleRate || 48000),
    blockSize: Number(opts.blockSize || 128),
    call: (cmd, ...args) => Promise.resolve(backend.call(cmd, ...args)),
    start: () => Promise.resolve(backend.start ? backend.start() : backend.call('play')),
    stop: () => Promise.resolve(backend.call('stop')),
    sendMidi(status, d1 = 0, d2 = 0) {
      if (typeof backend.midi === 'function') backend.midi(status, d1, d2);
    },
    subscribeStatus(fn) {
      statusListeners.add(fn);
      if (typeof backend.addEventListener === 'function') {
        backend.addEventListener('s88status', fn);
        return () => {
          statusListeners.delete(fn);
          backend.removeEventListener?.('s88status', fn);
        };
      }
      return () => { statusListeners.delete(fn); };
    },
    subscribeTaps(fn) {
      tapListeners.add(fn);
      return () => { tapListeners.delete(fn); };
    },
    dispose() {
      statusListeners.clear();
      tapListeners.clear();
    },
  };
}

/** Lightweight deterministic mock AudioHost for pure Node tests without WASM. */
export function createMockHost(handlers = {}, opts = {}) {
  const sampleRate = Number(opts.sampleRate || 48000);
  const blockSize = Number(opts.blockSize || 128);
  const log = [];
  let running = false;
  const statusListeners = new Set();
  const tapListeners = new Set();
  return {
    kind: /** @type {const} */ ('mock'),
    sampleRate,
    blockSize,
    log,
    call: async (cmd, ...args) => {
      log.push({ cmd, args });
      return typeof handlers[cmd] === 'function' ? handlers[cmd](...args) : true;
    },
    start: async () => { running = true; log.push({ cmd: 'start', args: [] }); },
    stop: async () => { running = false; log.push({ cmd: 'stop', args: [] }); },
    sendMidi(status, d1 = 0, d2 = 0) { log.push({ cmd: 'midi', args: [status, d1, d2] }); },
    renderBlocks(count, frames = blockSize) {
      const total = Math.max(0, Math.round(count)) * Math.max(1, Math.round(frames));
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
    subscribeStatus(fn) { statusListeners.add(fn); return () => { statusListeners.delete(fn); }; },
    subscribeTaps(fn) { tapListeners.add(fn); return () => { tapListeners.delete(fn); }; },
    dispose() { running = false; statusListeners.clear(); tapListeners.clear(); },
  };
}
