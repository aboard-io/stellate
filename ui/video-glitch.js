// The film's breaker, on the page: ui/video-glitch.wasm (src/vse88/Glitch.cpp), which writes a picture as a real JPEG file,
// damages the file and decodes it, and which moves pictures by another's vectors as a datamosh does. Everything is by the
// picture, the settings and the seed, on a picture of one size (640 x 360) whatever the stage's, so the film exported is the
// film seen. About 4 ms a picture; it is on the page's thread and never on the sound's. Defines window.S88VideoGlitch.
(function (root) {
  'use strict';
  const W = 640,
    H = 360,
    BYTES = W * H * 4;
  /** @type {any} */
  let g = null;
  /** @type {Promise<boolean> | null} */
  let loading = null;
  /** @type {any} */
  let out = null;
  /** @type {any} */
  let small = null;

  /** a canvas read back often: kept in memory and not on the graphics card @param {number} w @param {number} h */
  function canvas(w, h) {
    const c = root.document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    return { c, ctx };
  }
  /** @param {BufferSource} [bytes] the module, where it is not fetched (the tests) */
  function load(bytes) {
    if (loading) return loading;
    loading = (async () => {
      const wasm = bytes || (await (await fetch('video-glitch.wasm')).arrayBuffer());
      const { instance } = await WebAssembly.instantiate(wasm, {
        env: { emscripten_notify_memory_growth() {} },
      });
      const made = /** @type {any} */ (instance.exports);
      made._initialize();
      made.gl_size(W, H);
      g = made;
      if (typeof CustomEvent === 'function') root.dispatchEvent(new CustomEvent('video-picture'));
      return true;
    })();
    loading.catch(() => {
      loading = null;
    });
    return loading;
  }
  /** a picture's bytes in the module. (Its memory may have moved, so they are asked for each time) @param {number} i */
  const pic = i => new Uint8ClampedArray(g.memory.buffer, g.gl_pic(i), BYTES);
  /** @param {number} i @param {{ ctx: any }} from */
  const put = (i, from) => pic(i).set(from.ctx.getImageData(0, 0, W, H).data);
  /** what came out, on a canvas. Its alpha is nought where the file was whole */
  function shown() {
    out = out || { ...canvas(W, H), image: null };
    out.image = out.image || out.ctx.createImageData(W, H);
    out.image.data.set(pic(2));
    out.ctx.putImageData(out.image, 0, 0);
    return out.c;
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
  // ---- the place where a library of effects and wipes is plugged in (ui/lib/glitch: S88GlitchEffects and S88GlitchWipes). Each has
  // SPECS, and make(id, settings, seed) gives { history, reset(), frame(picture, step, drive) }, or for a wipe frame(a, b, t,
  // drive). A picture is { data, w, h }. One that remembers is run again from as far back as its history when it is come to
  // by a jump, so that a frame is the same however it was reached
  /** @typedef {{ data: Uint8ClampedArray, w: number, h: number }} Picture */
  const LIBRARY = { effect: 'S88GlitchEffects', wipe: 'S88GlitchWipes' };
  // While it plays, one that is slower than the page leaves steps out and is `rough`: an export, or the page at rest, runs it again
  /** @type {Map<string, { made: any, step: number, last: Uint8ClampedArray | null, rough: boolean, ms: number }>} */
  const plugged = new Map();
  /** what the library has of a kind @param {'effect' | 'wipe'} kind @returns {any[]} */
  const specs = kind => (root[LIBRARY[kind]] && root[LIBRARY[kind]].SPECS) || [];
  /** @param {{ kind: 'effect' | 'wipe', id: string, settings: any, seed: number, key: string, step: number, most: number,
   *   frame: (made: any, step: number) => Picture | null }} q most: 1 while it plays, 999 for every step. frame: one step of it,
   *   or null when a picture is not here yet
   * @returns {any} the picture on a canvas, or null */
  function plug(q) {
    const key = [q.kind, q.id, q.key, q.seed, JSON.stringify(q.settings || {})].join(':');
    let m = plugged.get(key);
    if (!m) {
      m = {
        made: root[LIBRARY[q.kind]].make(q.id, q.settings, q.seed),
        step: -1,
        last: null,
        rough: false,
        ms: 0,
      };
      plugged.set(key, m);
      if (plugged.size > 12) plugged.delete(/** @type {string} */ (plugged.keys().next().value));
    }
    const back = Math.max(0, m.made.history | 0);
    const every = q.most > 1;
    if (q.step < m.step || (every ? m.rough || q.step - m.step > back + 1 : q.step - m.step > 60)) {
      m.made.reset();
      m.step = (every ? Math.max(0, q.step - back) : q.step) - 1;
      m.rough = !every && back > 0;
    }
    // (as many steps as fit in part of a frame of the page)
    const fit = every ? q.most : Math.max(1, Math.floor(12 / Math.max(1, m.ms)));
    if (q.step - m.step > fit) {
      m.step = q.step - fit;
      m.rough = m.rough || back > 0;
    }
    for (let left = fit; m.step < q.step && left > 0; left--) {
      const from = performance.now(),
        one = q.frame(m.made, m.step + 1);
      m.ms = m.ms * 0.8 + (performance.now() - from) * 0.2;
      if (!one) break;
      m.last = one.data;
      m.step++;
    }
    if (!m.last) return null;
    out = out || { ...canvas(W, H), image: null };
    out.image = out.image || out.ctx.createImageData(W, H);
    out.image.data.set(m.last);
    out.ctx.putImageData(out.image, 0, 0);
    return out.c;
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
    canvas,
    take,
    broken,
    breaks,
    mosh,
    file,
    specs,
    plug,
    read,
    forget: () => {
      moshes.clear();
      plugged.clear();
    },
    /** the module, for what tests it */ raw: () => g,
  };
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
