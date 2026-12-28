// The film's breaker, on the page: ui/video-glitch.wasm (src/vse88/Glitch.cpp) and the library
// worker (ui/lib/glitch/worker.js). Everything is deterministic by picture, settings and seed
// at 640x360 whatever the stage size, so the film exported is the film seen.
// - During playback, library glitches run in the dedicated worker: the page and audio never
//   stall, and a late frame shows the last good one.
// - During export (exact mode), every required frame is awaited in strict order in the worker.
// - Which backend (WASM or JS) is used is decided once and shared with the worker.
// Defines window.S88VideoGlitch.
(function (root) {
  'use strict';
  const W = 640,
    H = 360,
    BYTES = W * H * 4;
  const WORKER_URL = (() => {
    try {
      const s = root.document && root.document.currentScript && root.document.currentScript.src;
      if (s) return new URL('lib/glitch/worker.js', s).href;
    } catch (_) {}
    return 'lib/glitch/worker.js';
  })();

  /** @type {any} */
  let g = null;
  /** @type {ArrayBuffer | null} */
  let wasmBytes = null;
  /** @type {'pending' | 'wasm' | 'js'} */
  let backendMode = 'pending';
  /** @type {Promise<boolean> | null} */
  let loading = null;
  /** @type {any} */
  let out = null;
  /** @type {any} */
  let small = null;

  function notify() {
    if (typeof CustomEvent === 'function' && typeof root.dispatchEvent === 'function') {
      root.dispatchEvent(new CustomEvent('video-picture'));
    }
  }

  /** a canvas read back often: kept in memory and not on the graphics card @param {number} w @param {number} h */
  function canvas(w, h) {
    const c = root.document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    return { c, ctx };
  }

  /** Bind WASM kernels (if exported) to the local JS glitch modules once. */
  function bindLocalWasm(exp) {
    if (root.S88GlitchJpeg && typeof root.S88GlitchJpeg.useWasm === 'function') {
      root.S88GlitchJpeg.useWasm(exp);
    }
    if (root.S88GlitchMotion && typeof root.S88GlitchMotion.useWasm === 'function') {
      root.S88GlitchMotion.useWasm(exp);
    }
  }

  /** Decide the backend once: WASM if loaded and allowed, else JS.
   * @param {'wasm' | 'js'} mode */
  function decideOnce(mode) {
    if (backendMode !== 'pending') return backendMode;
    backendMode = mode;
    if (mode === 'js') bindLocalWasm(null);
    if (workerTransport) syncWorkerBackend();
    return backendMode;
  }

  /** @param {BufferSource} [bytes] the module, where it is not fetched (the tests) */
  function load(bytes) {
    if (backendMode === 'js') return Promise.resolve(false);
    if (loading) return loading;
    loading = (async () => {
      try {
        const raw = bytes || (await (await fetch('video-glitch.wasm')).arrayBuffer());
        const copy = raw instanceof ArrayBuffer
          ? raw.slice(0)
          : raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
        const { instance } = await WebAssembly.instantiate(copy, {
          env: { emscripten_notify_memory_growth() {} },
        });
        const made = /** @type {any} */ (instance.exports);
        if (typeof made._initialize === 'function') made._initialize();
        made.gl_size(W, H);
        g = made;
        wasmBytes = copy;
        decideOnce('wasm');
        if (backendMode === 'wasm') bindLocalWasm(made);
        notify();
        return true;
      } catch (e) {
        decideOnce('js');
        loading = null;
        return false;
      }
    })();
    return loading;
  }

  /** Force backend choice before load (used by tests comparing WASM vs JS parity).
   * @param {'wasm' | 'js'} mode */
  function setBackend(mode) {
    backendMode = mode;
    if (mode === 'js') {
      bindLocalWasm(null);
      if (workerTransport) syncWorkerBackend();
    } else if (g) {
      bindLocalWasm(g);
      if (workerTransport) syncWorkerBackend();
    }
  }

  /** a picture's bytes in the module. (Its memory may have moved, so they are asked for each time) @param {number} i */
  const pic = i => new Uint8ClampedArray(g.memory.buffer, g.gl_pic(i), BYTES);
  /** @param {number} i @param {{ ctx: any }} from */
  const put = (i, from) => pic(i).set(from.ctx.getImageData(0, 0, W, H).data);
  /** write an RGBA buffer onto the shared output canvas */
  function blit(rgba) {
    out = out || { ...canvas(W, H), image: null };
    out.image = out.image || out.ctx.createImageData(W, H);
    out.image.data.set(rgba);
    out.ctx.putImageData(out.image, 0, 0);
    return out.c;
  }
  /** what came out, on a canvas. Its alpha is nought where the file was whole */
  function shown() {
    return blit(pic(2));
  }
  /** which blocks are the second picture's already, one pixel a block */
  function second() {
    const cols = g.gl_cols(),
      rows = g.gl_rows(),
      n = cols * rows;
    small = small || { ...canvas(cols, rows), image: null };
    small.image = small.image || small.ctx.createImageData(cols, rows);
    const from = new Uint8Array(g.memory.buffer, g.gl_state(), n),
      d = small.image.data;
    for (let i = 0; i < n; i++) d[i * 4 + 3] = from[i] === 1 ? 255 : 0;
    small.ctx.putImageData(small.image, 0, 0);
    return small.c;
  }
  const part = (/** @type {number} */ v) => Math.max(0, Math.min(1, v / 100));

  /** the wipes: how each takes the first picture's file over. run is in blocks of 16 pixels, 40 to a row */
  const TAKES = {
    JPEG: { quality: 32, run: 40, spread: 0.45, flips: 0.7, drift: 0.05, table: 0.1, down: 0.45 },
    TABLES: { quality: 55, run: 40, spread: 0.25, flips: 0.1, drift: 0, table: 1, down: 0.1 },
    FLOOD: { quality: 38, run: 40, spread: 0.7, flips: 0.15, drift: 0.12, table: 0, down: 0 },
    TEAR: { quality: 30, run: 10, spread: 0.3, flips: 0.9, drift: 0, table: 0.1, down: 0.8 },
  };
  /** the first picture's file as the second takes it over
   * @param {{ ctx: any }} a @param {{ ctx: any }} b @param {number} t @param {string} kind @param {number} amount 0 to 1
   * @param {number} seed @param {number} [soft] how long each part is broken, 0 to 100, 24 as it was made */
  function take(a, b, t, kind, amount, seed, soft = 24) {
    const k = TAKES[/** @type {keyof typeof TAKES} */ (kind)] || TAKES.JPEG;
    put(0, a);
    put(1, b);
    const spread = Math.max(0.05, Math.min(1, k.spread * (0.4 + soft / 40)));
    g.gl_take(
      k.quality,
      k.run,
      t,
      spread,
      k.flips * amount,
      k.drift * amount,
      k.table * amount,
      k.down,
      seed
    );
    return { broken: shown(), second: second() };
  }
  /** one picture broken. what: the effect's name; amount, a and b from 0 to 100
   * @param {{ ctx: any }} from @param {string} what @param {number} amount @param {number} a @param {number} b @param {number} seed */
  function broken(from, what, amount, a, b, seed) {
    put(0, from);
    const k = part(amount),
      x = part(a),
      y = part(b);
    // (how far damage can go before the reader falls into step again: a quarter of a row, up to eight rows)
    const run = Math.round(10 * Math.pow(32, y));
    if (what === 'JPEG') g.gl_break(Math.round(70 - x * 68), run, k, 0, 0, 0, k * 0.25, seed);
    else if (what === 'TABLES') g.gl_break(Math.round(80 - x * 70), 40, 0, 0, k, 0, 0, seed);
    else if (what === 'DRIFT') g.gl_break(60, run, 0, k * k * 0.12 + k * 0.004, 0, 0, 0, seed);
    else if (what === 'ORDER') g.gl_break(75, Math.max(1, Math.round(1 + x * 39)), 0, 0, 0, k, 0, seed);
    else if (what === 'SORT')
      g.gl_sort(
        Math.round(x * 200),
        Math.round(Math.min(255, x * 200 + 40 + k * 215)),
        Math.round(4 + k * k * 420),
        y > 0.5 ? 1 : 0,
        seed
      );
    return shown();
  }
  /** @param {string} what is it one of those above? */
  const breaks = what => ['JPEG', 'TABLES', 'DRIFT', 'ORDER', 'SORT'].includes(what);

  // ---- the datamosh: a decoder's memory, which is run on from picture to picture. A mosh is asked for by where it is, and one
  // that is further on, or was left, is run again from its beginning
  /** @type {Map<string, { step: number, acc: Uint8ClampedArray, was: Uint8ClampedArray, vx: Int16Array, vy: Int16Array }>} */
  const moshes = new Map();
  /** @param {{ key: string, step: number, most: number, first: () => { ctx: any } | null,
   *   at: (step: number) => { ctx: any } | null, gain: number, rest: number, fresh: (step: number) => number, seed: number }} q
   *   first: the picture the decoder has. at: the second film's at a step. null: it is not here yet
   * @returns {any} the picture, or null when there is none yet */
  function mosh(q) {
    let m = moshes.get(q.key);
    if (!m || m.step > q.step) {
      const a = q.first(),
        b = q.at(0);
      if (!a || !b) return null;
      const cells = g.gl_cols() * g.gl_rows();
      m = {
        step: 0,
        acc: new Uint8ClampedArray(BYTES),
        was: new Uint8ClampedArray(BYTES),
        vx: new Int16Array(cells),
        vy: new Int16Array(cells),
      };
      m.acc.set(a.ctx.getImageData(0, 0, W, H).data);
      m.was.set(b.ctx.getImageData(0, 0, W, H).data);
      moshes.set(q.key, m);
      if (moshes.size > 6) moshes.delete(/** @type {string} */ (moshes.keys().next().value));
    }
    const cells = m.vx.length;
    const vector = (/** @type {number} */ i) => new Int16Array(g.memory.buffer, g.gl_vectors(i), cells);
    pic(3).set(m.acc);
    pic(2).set(m.acc);
    pic(4).set(m.was);
    vector(0).set(m.vx);
    vector(1).set(m.vy);
    let left = q.most;
    while (m.step < q.step && left-- > 0) {
      const b = q.at(m.step + 1);
      if (!b) break;
      put(5, b);
      g.gl_motion();
      g.gl_move(q.gain, q.rest, q.fresh(m.step + 1), q.seed);
      g.gl_copy(5, 4);
      m.step++;
    }
    m.acc.set(pic(3));
    m.was.set(pic(4));
    m.vx.set(vector(0));
    m.vy.set(vector(1));
    return shown();
  }

  // ---- library effects and wipes (ui/lib/glitch/): run off-thread in ui/lib/glitch/worker.js.
  // Playback dispatches asynchronously and returns the last good frame if the worker is busy.
  // Export (exact mode) queues every required history frame with keep:true and waits for the reply.
  /** @typedef {{ data: Uint8ClampedArray, w: number, h: number }} Picture */
  const LIBRARY = { effect: 'S88GlitchEffects', wipe: 'S88GlitchWipes' };
  /** @type {any} */
  let workerTransport = null;
  let workerSynced = '';
  let msgSeq = 1;
  /** @type {Map<number, (reply: any) => void>} */
  const inflight = new Map();
  const workerStats = { sent: 0, done: 0, dropped: 0, syncFallback: 0, mainMs: 0 };

  /** Fast 32-bit sample hash of an RGBA buffer to detect edited inputs at the same step.
   * @param {Uint8ClampedArray} data */
  function sampleHash(data) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < data.length; i += 64) {
      h = Math.imul(h ^ data[i] ^ (data[i + 1] << 8) ^ (data[i + 2] << 16), 16777619) >>> 0;
    }
    return h;
  }

  /** @param {any} reply */
  function onWorkerMessage(reply) {
    if (!reply || typeof reply !== 'object') return;
    if (reply.dropped) workerStats.dropped++;
    else if (reply.ok && reply.data) workerStats.done++;
    const cb = inflight.get(reply.id);
    if (cb) {
      inflight.delete(reply.id);
      cb(reply);
    }
  }

  function syncWorkerBackend() {
    if (!workerTransport || backendMode === 'pending') return;
    const tag = backendMode + ':' + (wasmBytes ? wasmBytes.byteLength : 0);
    if (workerSynced === tag) return;
    workerSynced = tag;
    if (backendMode === 'wasm' && wasmBytes) {
      const copy = wasmBytes.slice(0);
      workerTransport.post({ id: ++msgSeq, type: 'wasm', bytes: copy }, [copy]);
    } else {
      workerTransport.post({ id: ++msgSeq, type: 'backend', mode: 'js' });
    }
  }

  /** Start or return the active worker transport (Web Worker, injected worker, or async fallback). */
  function getWorker() {
    if (workerTransport) {
      syncWorkerBackend();
      return workerTransport;
    }
    if (typeof root.Worker === 'function') {
      try {
        const w = new root.Worker(WORKER_URL);
        w.onmessage = (/** @type {any} */ ev) => onWorkerMessage(ev.data);
        w.onerror = () => {
          // Worker failed to boot (e.g. restricted origin): fall back to async handler and settle waiters.
          const old = [...inflight.values()];
          inflight.clear();
          workerTransport = null;
          workerSynced = '';
          for (const cb of old) cb({ ok: false, dropped: true, error: S88L10n.t('ui-video-glitch-worker-failed-error') });
        };
        workerTransport = {
          kind: 'web-worker',
          post: (/** @type {any} */ msg, /** @type {any[]} */ xfer) =>
            xfer && xfer.length ? w.postMessage(msg, xfer) : w.postMessage(msg),
          terminate: () => w.terminate(),
        };
        syncWorkerBackend();
        return workerTransport;
      } catch (_) {}
    }
    // Async in-process fallback when Web Workers are unavailable (e.g. headless DOM tests).
    if (root.S88GlitchWorker && typeof root.S88GlitchWorker.createHandler === 'function') {
      const handler = root.S88GlitchWorker.createHandler(reply => onWorkerMessage(reply));
      workerTransport = {
        kind: 'inline-async',
        post: (/** @type {any} */ msg) => handler.enqueue(msg),
        terminate: () => handler.reset(),
      };
      syncWorkerBackend();
      return workerTransport;
    }
    return null;
  }

  /** Inject a custom worker transport (e.g. Node worker_threads.Worker in tests).
   * @param {{ postMessage: (msg: any, xfer?: any[]) => void, on?: Function, addEventListener?: Function, terminate?: Function } | null} w */
  function useWorker(w) {
    if (workerTransport && workerTransport.terminate) {
      try { workerTransport.terminate(); } catch (_) {}
    }
    workerTransport = null;
    workerSynced = '';
    cancelExact();
    plugged.clear();
    if (!w) return;
    if (typeof w.on === 'function') {
      w.on('message', onWorkerMessage);
    } else if (typeof w.addEventListener === 'function') {
      w.addEventListener('message', (/** @type {any} */ ev) => onWorkerMessage(ev.data));
    }
    workerTransport = {
      kind: 'custom',
      post: (/** @type {any} */ msg, /** @type {any[]} */ xfer) =>
        xfer && xfer.length ? w.postMessage(msg, xfer) : w.postMessage(msg),
      terminate: () => w.terminate && w.terminate(),
    };
    syncWorkerBackend();
  }

  /** @param {'effect' | 'wipe'} kind @param {string} id @param {any} settings */
  function historyInfo(kind, id, settings) {
    const lib = root[LIBRARY[kind]];
    const spec = lib && lib.SPEC_BY_ID && lib.SPEC_BY_ID[id];
    const s = settings || {};
    const get = (k, def) => (s[k] != null && Number.isFinite(Number(s[k])) ? Number(s[k]) : def);
    const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
    if (kind === 'effect') {
      if (id === 'datamosh') { const c = clamp(Math.round(get('reset', 24)), 1, 32); return { back: c, cycle: c }; }
      if (id === 'lost-p-frames') { const c = clamp(Math.round(get('refresh', 24)), 2, 32); return { back: c, cycle: c }; }
      if (id === 'vector-freeze') { const c = clamp(Math.round(get('hold', 12)), 1, 32); return { back: c, cycle: c }; }
      if (id === 'restart-loss') return { back: clamp(Math.round(get('conceal', 3)), 0, 8), cycle: 0 };
      if (id === 'interlace') return { back: clamp(Math.round(get('gap', 2)), 1, 6), cycle: 0 };
      if (id === 'buffer-reuse') return { back: clamp(Math.round(get('age', 10)), 1, 32), cycle: 0 };
      if (id === 'feedback') return { back: 32, cycle: 0 };
    } else {
      if (id === 'motion-theft') { const c = clamp(Math.round(get('refresh', 12)), 1, 32); return { back: c, cycle: c }; }
      if (id === 'decoder-catch-up') { const c = clamp(Math.round(get('burst', 4)), 1, 12); return { back: c * 2, cycle: c }; }
      if (id === 'field-change') return { back: clamp(Math.round(get('gap', 3)), 1, 8), cycle: 0 };
      if (id === 'feedback-tunnel') return { back: 16, cycle: 0 };
    }
    return { back: Math.max(0, (spec && spec.history) | 0), cycle: 0 };
  }

  /** @typedef {{ playLast: Uint8ClampedArray | null, playStep: number, playInFlight: number,
   *   exact: Map<string, Uint8ClampedArray>, exactStep: number,
   *   exactPending: Promise<any> | null, exactWantStep: number,
   *   exactReplay: { step: number, what: string, targetInp: any, next: number, needReset: boolean } | null,
   *   syncInst: any, syncStep: number, syncLast: Uint8ClampedArray | null }} PlugSlot */
  /** @type {Map<string, PlugSlot>} */
  const plugged = new Map();
  /** how many finished pictures one glitch keeps while a film is made: as far back as any glitch looks */
  const EXACT_KEPT = 72;
  /** @type {Set<() => void>} */
  const exactCancelers = new Set();
  /** Slots pinned for the duration of the active exactFrame so >16 simultaneous effects never thrash. */
  const pinnedSlots = new Set();
  let exactDepth = 0;

  /** what the library has of a kind @param {'effect' | 'wipe'} kind @returns {any[]} */
  const specs = kind => (root[LIBRARY[kind]] && root[LIBRARY[kind]].SPECS) || [];

  /** Evict unpinned, idle LRU slots when plugged exceeds 16. @param {string} skipKey */
  function prunePlugged(skipKey) {
    if (plugged.size <= 16) return;
    for (const [k, slot] of [...plugged]) {
      if (plugged.size <= 16) break;
      if (k === skipKey || pinnedSlots.has(k) || slot.exactPending) continue;
      plugged.delete(k);
    }
  }

  function beginExact() {
    exactDepth++;
  }

  function endExact() {
    exactDepth = Math.max(0, exactDepth - 1);
    if (exactDepth === 0) {
      pinnedSlots.clear();
      prunePlugged('');
    }
  }

  /** @param {string} key @param {boolean} [pin] @returns {PlugSlot} */
  function slotOf(key, pin) {
    let m = plugged.get(key);
    if (!m) {
      m = {
        playLast: null,
        playStep: -1,
        playInFlight: 0,
        exact: new Map(),
        exactStep: -1,
        exactPending: null,
        exactWantStep: -1,
        exactReplay: null,
        syncInst: null,
        syncStep: -1,
        syncLast: null,
      };
      plugged.set(key, m);
    } else {
      plugged.delete(key);
      plugged.set(key, m);
    }
    if (pin && exactDepth > 0) pinnedSlots.add(key);
    prunePlugged(key);
    return m;
  }

  /** Post one glitch step to the worker, transferring copied RGBA buffers. */
  function postStep(w, opts) {
    const id = ++msgSeq;
    const aCopy = opts.a.data.slice();
    const xfer = [aCopy.buffer];
    /** @type {any} */
    const msg = {
      id,
      key: opts.workerKey,
      kind: opts.kind,
      name: opts.name,
      settings: opts.settings,
      seed: opts.seed,
      step: opts.step,
      t: opts.t,
      drive: opts.drive,
      keep: !!opts.keep,
      reset: !!opts.reset,
      a: { data: aCopy.buffer, w: opts.a.w, h: opts.a.h },
    };
    if (opts.deadline != null) msg.deadline = opts.deadline;
    if (opts.b) {
      const bCopy = opts.b.data.slice();
      msg.b = { data: bCopy.buffer, w: opts.b.w, h: opts.b.h };
      xfer.push(bCopy.buffer);
    }
    workerStats.sent++;
    w.post(msg, xfer);
    return id;
  }

  /** Run a library glitch effect or wipe.
   * - Playback (`!q.exact && !q.sync`): offloads to the worker, never stalls main thread,
   *   and returns the last good frame if the worker is still busy.
   * - Export / settle (`q.exact`): replays exact history in the worker (`keep: true`) and pushes
   *   the completion promise via `q.wait(promise)` so `exactFrame` awaits every frame.
   * - Sync thumbnail (`q.sync`): runs synchronously via the decided backend.
   * @param {{ kind: 'effect' | 'wipe', id: string, settings: any, seed: number, key: string,
   *   step: number, most?: number, exact?: boolean, sync?: boolean,
   *   wait?: (p: Promise<any>) => void,
   *   inputs?: (step: number) => { a: Picture, b?: Picture, t: number, drive?: any } | null,
   *   frame?: (made: any, step: number) => Picture | null }} q
   * @returns {any} canvas or null */
  function plug(q) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const key = [q.kind, q.id, q.key, q.seed, JSON.stringify(q.settings || {})].join(':');
    const isExact = q.exact != null ? !!q.exact : (q.most || 1) > 1 && !q.sync;
    const isSync = !!q.sync || !q.inputs;
    const m = slotOf(key, isExact);
    const info = historyInfo(q.kind, q.id, q.settings);

    // ---- Sync fallback path (thumbnails / legacy callers passing q.frame without q.inputs)
    if (isSync) {
      workerStats.syncFallback++;
      if (!m.syncInst) m.syncInst = root[LIBRARY[q.kind]].make(q.id, q.settings, q.seed);
      const back = info.back;
      if (q.step < m.syncStep || q.step - m.syncStep > back + 1) {
        m.syncInst.reset();
        const start = info.cycle > 0 ? Math.floor(q.step / info.cycle) * info.cycle : Math.max(0, q.step - back);
        m.syncStep = start - 1;
      }
      while (m.syncStep < q.step) {
        const nextStep = m.syncStep + 1;
        let one = null;
        if (q.inputs) {
          const inp = q.inputs(nextStep);
          if (!inp) break;
          one = q.kind === 'wipe'
            ? m.syncInst.frame(inp.a, inp.b, inp.t, inp.drive)
            : m.syncInst.frame(inp.a, inp.t, inp.drive);
        } else if (q.frame) {
          one = q.frame(m.syncInst, nextStep);
        }
        if (!one) break;
        m.syncLast = one.data.slice();
        m.syncStep = nextStep;
      }
      return m.syncLast ? blit(m.syncLast) : null;
    }

    const w = getWorker();
    if (!w) {
      // No worker and no inline handler loaded: fall back to sync so we never render blank.
      return plug({ ...q, sync: true });
    }

    // ---- Export / Exact mode: wait for every required frame in the worker
    if (isExact) {
      if (m.exactReplay && m.exactReplay.step !== q.step) m.exactReplay = null;
      if (m.exactReplay) {
        const had = m.exact.get(m.exactReplay.what);
        if (had) {
          m.exactReplay = null;
          return blit(had);
        }
        if (m.exactPending && m.exactWantStep === q.step) {
          if (q.wait) q.wait(m.exactPending);
          return null;
        }
      } else {
        const targetInp = q.inputs(q.step);
        if (!targetInp) return null;
        const inHash =
          (sampleHash(targetInp.a.data) ^
            (targetInp.b ? Math.imul(sampleHash(targetInp.b.data), 31) : 0) ^
            Math.round((targetInp.t || 0) * 10000) ^
            Math.round((typeof targetInp.drive === 'number' ? targetInp.drive : 1) * 1000)) >>>
          0;
        // (a wipe asks for the glitched picture at several steps in turn, so more than the last one is kept)
        // (two moments can fall in one step, with a picture each)
        const what = q.step + ' ' + inHash,
          had = m.exact.get(what);
        if (had) return blit(had);
        if (m.exactPending && m.exactWantStep === q.step) {
          if (q.wait) q.wait(m.exactPending);
          return null;
        }
        // Compute exact replay window [fromStep .. q.step] so seek == sequential play.
        let fromStep = q.step;
        let needReset = false;
        const sequential = m.exactStep >= 0 && q.step === m.exactStep + 1;
        const sameCycle =
          info.cycle === 0 || Math.floor(q.step / info.cycle) === Math.floor(m.exactStep / info.cycle);
        if (sequential) {
          fromStep = q.step;
          needReset = false;
        } else if (m.exactStep >= 0 && q.step > m.exactStep && q.step - m.exactStep <= Math.max(16, info.back) && sameCycle) {
          fromStep = m.exactStep + 1;
          needReset = false;
        } else if (info.back === 0) {
          fromStep = q.step;
          needReset = false;
        } else {
          needReset = true;
          if (info.cycle > 0) {
            if (q.kind === 'wipe' && q.step <= 32) {
              fromStep = 0;
            } else {
              fromStep = Math.floor(q.step / info.cycle) * info.cycle;
            }
          } else {
            fromStep = Math.max(0, q.step - info.back);
          }
        }
        m.exactReplay = { step: q.step, what, targetInp, next: fromStep, needReset };
      }
      // Submit consecutive available history frames incrementally so small footage caches never thrash.
      const rep = m.exactReplay;
      const batch = [];
      for (let n = rep.next; n <= q.step; n++) {
        const inp = n === q.step ? rep.targetInp : q.inputs(n);
        if (!inp) break;
        batch.push({ step: n, inp });
      }
      if (!batch.length) return null;
      const workerKey = 'X:' + key;
      let lastId = 0;
      const lastStep = batch[batch.length - 1].step;
      for (let i = 0; i < batch.length; i++) {
        const item = batch[i];
        lastId = postStep(w, {
          workerKey,
          kind: q.kind,
          name: q.id,
          settings: q.settings,
          seed: q.seed,
          step: item.step,
          t: item.inp.t,
          drive: item.inp.drive,
          a: item.inp.a,
          b: item.inp.b,
          keep: true,
          reset: rep.needReset && i === 0,
        });
      }
      m.exactWantStep = q.step;
      const p = new Promise(resolve => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          exactCancelers.delete(cancel);
          if (m.exactPending === p) {
            m.exactPending = null;
            m.exactWantStep = -1;
          }
          resolve(null);
        };
        const cancel = () => {
          inflight.delete(lastId);
          finish();
        };
        exactCancelers.add(cancel);
        inflight.set(lastId, reply => {
          if (reply && reply.ok && !reply.dropped && reply.data) {
            const data = new Uint8ClampedArray(reply.data);
            m.exactStep = lastStep;
            if (lastStep === q.step) {
              m.exact.set(rep.what, data);
              if (m.exact.size > EXACT_KEPT) m.exact.delete(/** @type {string} */ (m.exact.keys().next().value));
              // Keep playback last-good frame aligned with exact settled frame!
              m.playLast = data;
              m.playStep = q.step;
              if (m.exactReplay === rep) m.exactReplay = null;
            } else if (m.exactReplay === rep) {
              rep.next = lastStep + 1;
              rep.needReset = false;
            }
          } else if (m.exactReplay === rep) {
            m.exactReplay = null;
          }
          finish();
        });
      });
      m.exactPending = p;
      if (q.wait) q.wait(p);
      return null;
    }

    // ---- Playback mode: never block the page or sound; show last good frame when late
    if (m.playStep === q.step && m.playLast) {
      return blit(m.playLast);
    }
    if (m.playInFlight === 0) {
      const inp = q.inputs(q.step);
      if (inp) {
        const jumped = m.playStep < 0 || q.step < m.playStep || q.step - m.playStep > 30;
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        m.playInFlight++;
        const id = postStep(w, {
          workerKey: 'P:' + key,
          kind: q.kind,
          name: q.id,
          settings: q.settings,
          seed: q.seed,
          step: q.step,
          t: inp.t,
          drive: inp.drive,
          a: inp.a,
          b: inp.b,
          keep: false,
          reset: jumped,
          deadline: now + 200,
        });
        inflight.set(id, reply => {
          m.playInFlight = Math.max(0, m.playInFlight - 1);
          if (reply && reply.ok && !reply.dropped && reply.data) {
            m.playLast = new Uint8ClampedArray(reply.data);
            m.playStep = reply.step;
            notify();
          }
        });
      }
    }
    if (typeof performance !== 'undefined') workerStats.mainMs = performance.now() - t0;
    return m.playLast ? blit(m.playLast) : null;
  }

  /** Cancel any in-flight exact/export worker requests immediately (e.g. export cancelled midway). */
  function cancelExact() {
    for (const fn of [...exactCancelers]) fn();
    exactCancelers.clear();
    pinnedSlots.clear();
    for (const m of plugged.values()) {
      m.exactPending = null;
      m.exactWantStep = -1;
      m.exactStep = -1;
      m.exactReplay = null;
      m.exact.clear();
    }
    if (workerTransport) {
      workerTransport.post({ id: ++msgSeq, type: 'reset', cancel: 'exact' });
    }
  }

  /** a canvas of the breaker's size as a picture @param {{ ctx: any }} from @returns {Picture} */
  const read = from => ({ data: from.ctx.getImageData(0, 0, W, H).data, w: W, h: H });

  /** the damaged file itself, as a decoder is given it (the tests, and a picture kept) */
  const file = () => {
    const at = g.gl_file();
    return new Uint8Array(g.memory.buffer, at, g.gl_fileSize()).slice();
  };

  root.S88VideoGlitch = {
    W,
    H,
    load,
    ready: () => !!g,
    backend: () => backendMode,
    setBackend,
    useWorker,
    workerStats,
    canvas,
    take,
    broken,
    breaks,
    mosh,
    file,
    specs,
    plug,
    read,
    beginExact,
    endExact,
    cancelExact,
    forget: () => {
      moshes.clear();
      cancelExact();
      plugged.clear();
      if (workerTransport) workerTransport.post({ id: ++msgSeq, type: 'reset' });
    },
    terminate: () => {
      cancelExact();
      if (workerTransport && workerTransport.terminate) workerTransport.terminate();
      workerTransport = null;
      workerSynced = '';
    },
    /** the module, for what tests it */ raw: () => g,
  };
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
