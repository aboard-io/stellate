// @ts-check
// Worker-ready entry point for ui/lib/glitch/ effects and wipes.
// Accepts { id, name, settings, seed, t, a, b } with transferred RGBA buffers,
// answers strictly in arrival order, and drops frames that are already late.
// Works in a browser Web Worker, Node worker_threads, or directly via UMD.
// Copyright (c) 2026 STELLATE 88 contributors. Licensed under the MIT License.
(function (root) {
'use strict';

/** @returns {{ Effects: any, Wipes: any }} */
function loadDeps() {
  if (typeof module === 'object' && module.exports && typeof require === 'function') {
    return {
      Effects: require('./effects.js'),
      Wipes: require('./wipes.js'),
    };
  }
  const scope = /** @type {any} */ (root);
  if (typeof scope.importScripts === 'function' && (!scope.S88GlitchEffects || !scope.S88GlitchWipes)) {
    scope.importScripts('./jpeg.js', './motion.js', './effects.js', './wipes.js');
  }
  return {
    Effects: scope.S88GlitchEffects,
    Wipes: scope.S88GlitchWipes,
  };
}

/** @returns {number} */
function defaultNow() {
  if (typeof performance === 'object' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/** @param {string} name */
function normId(name) {
  return String(name || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
}

/** @param {any} obj */
function stableKey(obj) {
  if (!obj || typeof obj !== 'object') return '';
  const keys = Object.keys(obj).sort();
  let s = '';
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    s += k + '=' + String(obj[k]) + ';';
  }
  return s;
}

/**
 * Unwrap a frame from { data, w, h } or a raw ArrayBuffer / typed array + fallback w, h.
 * @param {any} f
 * @param {number} [fw]
 * @param {number} [fh]
 * @returns {{ data: Uint8ClampedArray, w: number, h: number } | null}
 */
function unwrapFrame(f, fw, fh) {
  if (!f) return null;
  if (f instanceof ArrayBuffer) {
    if (!fw || !fh) return null;
    return { data: new Uint8ClampedArray(f), w: fw | 0, h: fh | 0 };
  }
  if (ArrayBuffer.isView(f)) {
    if (!fw || !fh) return null;
    const view = new Uint8ClampedArray(f.buffer, f.byteOffset, f.byteLength);
    return { data: view, w: fw | 0, h: fh | 0 };
  }
  if (typeof f === 'object' && f.data != null) {
    const w = (f.w || fw || 0) | 0;
    const h = (f.h || fh || 0) | 0;
    if (w <= 0 || h <= 0) return null;
    if (f.data instanceof ArrayBuffer) {
      return { data: new Uint8ClampedArray(f.data), w, h };
    }
    if (ArrayBuffer.isView(f.data)) {
      const view = new Uint8ClampedArray(f.data.buffer, f.data.byteOffset, f.data.byteLength);
      return { data: view, w, h };
    }
  }
  return null;
}

/**
 * Create an ordered, late-dropping worker message handler.
 * @param {(reply: any, transfers?: Transferable[]) => void} postFn
 * @param {{ now?: () => number, schedule?: (fn: () => void) => void, deps?: any }} [opts]
 */
function createHandler(postFn, opts) {
  const o = opts || {};
  const deps = o.deps || loadDeps();
  const Effects = deps.Effects;
  const Wipes = deps.Wipes;
  const now = o.now || defaultNow;
  const schedule = o.schedule || (fn => { setTimeout(fn, 0); });

  /** @type {any[]} */
  const queue = [];
  let scheduled = false;
  const MAX_INST = 16;
  /** @type {Map<string, any>} */
  const instances = new Map();
  let backendMode = 'js';
  /** @type {Promise<void> | null} */
  let wasmReady = null;

  /** @param {any} msg */
  function isWipeMsg(msg) {
    if (msg.kind === 'wipe') return true;
    if (msg.kind === 'effect') return false;
    if (msg.b != null) return true;
    const id = normId(msg.name);
    return Boolean(Wipes && Wipes.SPEC_BY_ID[id] && !(Effects && Effects.SPEC_BY_ID[id]));
  }

  /** @param {any} msg */
  function msgKey(msg) {
    return msg && msg.key != null ? String(msg.key) : '';
  }

  /** @param {any} msg @param {boolean} isWipe */
  function getInstance(msg, isWipe) {
    const id = normId(msg.name);
    const seed = msg.seed == null ? 1337 : (msg.seed | 0);
    const key =
      msgKey(msg) + '|' + (isWipe ? 'W|' : 'E|') + id + '|' + seed + '|' + stableKey(msg.settings);
    let inst = instances.get(key);
    if (inst) {
      // Refresh LRU order.
      instances.delete(key);
      instances.set(key, inst);
      if (msg.reset) inst.reset();
      return inst;
    }
    inst = isWipe
      ? Wipes.make(id, msg.settings || null, seed)
      : Effects.make(id, msg.settings || null, seed);
    instances.set(key, inst);
    if (instances.size > MAX_INST) {
      let evict = null;
      for (const k of instances.keys()) {
        if (!k.startsWith('X:')) {
          evict = k;
          break;
        }
      }
      if (evict !== null) {
        instances.delete(evict);
      } else if (instances.size > 128) {
        const oldest = instances.keys().next().value;
        if (oldest !== undefined) instances.delete(oldest);
      }
    }
    return inst;
  }

  /** Load optional bit-exact WASM kernels once inside the worker.
   * @param {BufferSource} bytes */
  function initWasm(bytes) {
    if (wasmReady) return wasmReady;
    const scope = /** @type {any} */ (root);
    const Jpeg =
      (typeof module === 'object' && module.exports && require('./jpeg.js')) ||
      scope.S88GlitchJpeg;
    const Motion =
      (typeof module === 'object' && module.exports && require('./motion.js')) ||
      scope.S88GlitchMotion;
    wasmReady = WebAssembly.instantiate(bytes, {
      env: { emscripten_notify_memory_growth() {} },
    })
      .then(({ instance }) => {
        const exp = /** @type {any} */ (instance.exports);
        if (typeof exp._initialize === 'function') exp._initialize();
        if (Jpeg && typeof Jpeg.useWasm === 'function') Jpeg.useWasm(exp);
        if (Motion && typeof Motion.useWasm === 'function') Motion.useWasm(exp);
        backendMode = 'wasm';
      })
      .catch(() => {
        backendMode = 'js';
      });
    return wasmReady;
  }

  /** @param {any} msg */
  function renderOne(msg) {
    const id = msg.id;
    const key = msgKey(msg);
    const step = msg.step != null ? msg.step : (msg.t == null ? 0 : msg.t);
    const t0 = now();
    try {
      const isWipe = isWipeMsg(msg);
      const frameA = unwrapFrame(msg.a, msg.w, msg.h);
      if (!frameA) {
        postFn({ id, key, step, ok: false, dropped: false, error: 'Missing or invalid frame a' });
        return;
      }
      const inst = getInstance(msg, isWipe);
      let res;
      if (isWipe) {
        const frameB = unwrapFrame(msg.b, msg.w || frameA.w, msg.h || frameA.h);
        if (!frameB) {
          postFn({
            id, key, step, ok: false, dropped: false, error: 'Missing or invalid frame b for wipe',
          });
          return;
        }
        res = inst.frame(frameA, frameB, msg.t == null ? 0.5 : msg.t, msg.drive);
      } else {
        res = inst.frame(frameA, msg.t == null ? 0 : msg.t, msg.drive);
      }
      // Copy into a dedicated transferable ArrayBuffer so internal scratch is never detached.
      const outCopy = new Uint8ClampedArray(res.data.length);
      outCopy.set(res.data);
      const buf = outCopy.buffer;
      const ms = now() - t0;
      postFn(
        {
          id,
          key,
          step,
          ok: true,
          dropped: false,
          backend: backendMode,
          data: buf,
          w: res.w,
          h: res.h,
          t: msg.t == null ? 0 : msg.t,
          ms,
        },
        [buf]
      );
    } catch (err) {
      const message = err && err.message ? err.message : String(err);
      postFn({ id, key, step, ok: false, dropped: false, error: message });
    }
  }

  /** @param {string} key @returns {boolean} */
  function hasNewerFrame(key) {
    for (let i = 0; i < queue.length; i++) {
      const q = queue[i];
      if (!q || q.type === 'reset' || q.type === 'wasm' || q.type === 'backend') continue;
      if (msgKey(q) === key) return true;
    }
    return false;
  }

  /** Drop matching queued jobs and reset matching instances immediately on reset arrival.
   * @param {any} msg */
  function applyReset(msg) {
    const prefix = msg.key != null ? String(msg.key) + '|' : '';
    const exactOnly = msg.cancel === 'exact';
    const kept = [];
    for (let i = 0; i < queue.length; i++) {
      const q = queue[i];
      if (!q || q.type === 'wasm' || q.type === 'backend' || q.type === 'reset') {
        kept.push(q);
        continue;
      }
      const key = msgKey(q);
      const match = exactOnly
        ? !!q.keep || key.startsWith('X:')
        : !prefix || key === String(msg.key);
      if (!match) {
        kept.push(q);
        continue;
      }
      const step = q.step != null ? q.step : (q.t == null ? 0 : q.t);
      postFn({ id: q.id, key, step, ok: true, dropped: true, reason: 'cancelled' });
    }
    queue.length = 0;
    for (let i = 0; i < kept.length; i++) queue.push(kept[i]);
    if (exactOnly) {
      for (const k of [...instances.keys()]) {
        if (k.startsWith('X:')) instances.delete(k);
      }
    } else if (prefix) {
      for (const k of [...instances.keys()]) {
        if (k.startsWith(prefix)) instances.delete(k);
      }
    } else {
      for (const inst of instances.values()) inst.reset();
      instances.clear();
    }
    postFn({ id: msg.id, key: msgKey(msg), ok: true, dropped: false, reset: true });
  }

  /** Drain queued messages in strict FIFO arrival order. */
  function drainStep() {
    scheduled = false;
    while (queue.length > 0) {
      const msg = queue.shift();
      if (!msg || typeof msg !== 'object') continue;
      if (msg.type === 'wasm') {
        const done = () => {
          postFn({ id: msg.id, ok: true, dropped: false, backend: backendMode });
          if (queue.length > 0 && !scheduled) {
            scheduled = true;
            schedule(drainStep);
          }
        };
        if (msg.bytes) {
          initWasm(msg.bytes).then(done);
          return;
        }
        done();
        continue;
      }
      if (msg.type === 'backend') {
        const scope = /** @type {any} */ (root);
        const Jpeg =
          (typeof module === 'object' && module.exports && require('./jpeg.js')) ||
          scope.S88GlitchJpeg;
        const Motion =
          (typeof module === 'object' && module.exports && require('./motion.js')) ||
          scope.S88GlitchMotion;
        if (msg.mode === 'js') {
          if (Jpeg && typeof Jpeg.useWasm === 'function') Jpeg.useWasm(null);
          if (Motion && typeof Motion.useWasm === 'function') Motion.useWasm(null);
          backendMode = 'js';
        }
        postFn({ id: msg.id, ok: true, dropped: false, backend: backendMode });
        continue;
      }
      if (msg.type === 'reset') {
        applyReset(msg);
        continue;
      }
      const key = msgKey(msg);
      const step = msg.step != null ? msg.step : (msg.t == null ? 0 : msg.t);
      const pastDeadline = msg.deadline != null && now() > msg.deadline;
      const superseded = !msg.keep && hasNewerFrame(key);
      if (pastDeadline || superseded) {
        postFn({
          id: msg.id,
          key,
          step,
          ok: true,
          dropped: true,
          reason: 'late',
          lateByMs: pastDeadline ? Math.max(0, now() - msg.deadline) : 0,
        });
        continue;
      }
      renderOne(msg);
      if (queue.length > 0) {
        scheduled = true;
        schedule(drainStep);
        return;
      }
    }
  }

  /** @param {any} msg */
  function enqueue(msg) {
    if (msg && msg.type === 'reset') {
      applyReset(msg);
      return;
    }
    queue.push(msg);
    if (!scheduled) {
      scheduled = true;
      schedule(drainStep);
    }
  }

  /** Synchronously flush all queued messages (handy for deterministic tests). */
  function flush() {
    while (queue.length > 0) {
      drainStep();
    }
  }

  function reset() {
    queue.length = 0;
    for (const inst of instances.values()) inst.reset();
    instances.clear();
  }

  return {
    enqueue,
    flush,
    reset,
    pending: () => queue.length,
  };
}

// Auto-bind when running inside a browser Web Worker.
if (
  typeof self !== 'undefined' &&
  typeof /** @type {any} */ (self).importScripts === 'function' &&
  typeof /** @type {any} */ (self).postMessage === 'function'
) {
  const scope = /** @type {any} */ (self);
  const handler = createHandler((reply, transfers) => {
    if (transfers && transfers.length > 0) {
      scope.postMessage(reply, transfers);
    } else {
      scope.postMessage(reply);
    }
  });
  scope.onmessage = ev => {
    handler.enqueue(ev.data);
  };
}

// Auto-bind when executed as a Node worker_threads entry script.
if (typeof module === 'object' && module.exports && typeof require === 'function') {
  try {
    const wt = require('node:worker_threads');
    if (wt && !wt.isMainThread && wt.parentPort && require.main === module) {
      const port = wt.parentPort;
      const handler = createHandler((reply, transfers) => {
        if (transfers && transfers.length > 0) {
          port.postMessage(reply, transfers);
        } else {
          port.postMessage(reply);
        }
      });
      port.on('message', msg => {
        handler.enqueue(msg);
      });
    }
  } catch (_) {
    // Not in Node worker_threads; ignore.
  }
}

const api = {
  createHandler,
};

/** @type {any} */ (root).S88GlitchWorker = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : self);
