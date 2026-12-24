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
  let activeKey = '';
  /** @type {any} */
  let activeInst = null;

  /** @param {any} msg */
  function isWipeMsg(msg) {
    if (msg.kind === 'wipe') return true;
    if (msg.kind === 'effect') return false;
    if (msg.b != null) return true;
    const id = normId(msg.name);
    return Boolean(Wipes && Wipes.SPEC_BY_ID[id] && !(Effects && Effects.SPEC_BY_ID[id]));
  }

  /** @param {any} msg */
  function getInstance(msg, isWipe) {
    const id = normId(msg.name);
    const seed = msg.seed == null ? 1337 : (msg.seed | 0);
    const key = (isWipe ? 'W|' : 'E|') + id + '|' + seed + '|' + stableKey(msg.settings);
    if (activeInst && activeKey === key) {
      if (msg.reset) activeInst.reset();
      return activeInst;
    }
    if (isWipe) {
      activeInst = Wipes.make(id, msg.settings || null, seed);
    } else {
      activeInst = Effects.make(id, msg.settings || null, seed);
    }
    activeKey = key;
    return activeInst;
  }

  /** @param {any} msg */
  function renderOne(msg) {
    const id = msg.id;
    const t0 = now();
    try {
      const isWipe = isWipeMsg(msg);
      const frameA = unwrapFrame(msg.a, msg.w, msg.h);
      if (!frameA) {
        postFn({ id, ok: false, dropped: false, error: 'Missing or invalid frame a' });
        return;
      }
      const inst = getInstance(msg, isWipe);
      let res;
      if (isWipe) {
        const frameB = unwrapFrame(msg.b, msg.w || frameA.w, msg.h || frameA.h);
        if (!frameB) {
          postFn({ id, ok: false, dropped: false, error: 'Missing or invalid frame b for wipe' });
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
          ok: true,
          dropped: false,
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
      postFn({ id, ok: false, dropped: false, error: message });
    }
  }

  /** @returns {boolean} */
  function hasNewerFrame() {
    for (let i = 0; i < queue.length; i++) {
      if (queue[i] && queue[i].type !== 'reset') return true;
    }
    return false;
  }

  /** Drain queued messages in strict FIFO arrival order. */
  function drainStep() {
    scheduled = false;
    while (queue.length > 0) {
      const msg = queue.shift();
      if (!msg || typeof msg !== 'object') continue;
      if (msg.type === 'reset') {
        if (activeInst) activeInst.reset();
        activeInst = null;
        activeKey = '';
        postFn({ id: msg.id, ok: true, dropped: false, reset: true });
        continue;
      }
      const pastDeadline = msg.deadline != null && now() > msg.deadline;
      const superseded = !msg.keep && hasNewerFrame();
      if (pastDeadline || superseded) {
        postFn({
          id: msg.id,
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
    if (activeInst) activeInst.reset();
    activeInst = null;
    activeKey = '';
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
